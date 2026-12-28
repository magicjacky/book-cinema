#!/usr/bin/env python3
"""
BookCinema Skill 通用电影级配音、声效与母带混音引擎（零 npm 依赖，自动兼容 imageio-ffmpeg）
用法：
  python -X utf8 build_audio.py <project/script.json> [--bgm <optional_bgm.mp3>]

输入：任意书籍的 script.json（含 id, title, subtitle, style, aspect, voice, voice_eq, lines）
输出：同目录下生成 final_mix.m4a（48kHz 立体声 AAC，目标响度配置 -16 LUFS，人声闪避混音）+ timeline.json（精确毫秒时间轴）
"""
import argparse, asyncio, json, math, os, re, shutil, subprocess, sys, wave
import numpy as np
import edge_tts

SR = 44100
SKILL_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BGM_DIR = os.path.join(SKILL_ROOT, 'bgm')
REQ_FILE = os.path.join(SKILL_ROOT, 'requirements.txt')


def resolve_ffmpeg():
    """按优先级解析 ffmpeg：FFMPEG_PATH -> 系统 PATH -> Python imageio-ffmpeg（严禁 npm）。"""
    env_p = os.environ.get('FFMPEG_PATH', '').strip()
    if env_p and os.path.isfile(env_p):
        return env_p, 'env:FFMPEG_PATH'
    sys_p = shutil.which('ffmpeg')
    if sys_p:
        return sys_p, 'system:PATH'
    try:
        import imageio_ffmpeg
        pkg_p = imageio_ffmpeg.get_ffmpeg_exe()
        if pkg_p and os.path.isfile(pkg_p):
            return pkg_p, 'python:imageio-ffmpeg'
    except Exception:
        pass
    raise RuntimeError(
        'FFmpeg 未找到！请任选以下零 npm 方式之一安装后重试：\n'
        f'  1. 推荐（最快，PyPI 自带静态 ffmpeg）：python -m pip install -r "{REQ_FILE}"\n'
        '  2. 系统安装：Windows `winget install Gyan.FFmpeg` | macOS `brew install ffmpeg` | Linux `apt-get install -y ffmpeg`\n'
        '  3. 已有可执行文件：设置环境变量 FFMPEG_PATH=<ffmpeg绝对路径>\n'
        '注意：严禁使用 npm install ffmpeg-static。'
    )


def resolve_ffprobe(ffmpeg_bin):
    env_p = os.environ.get('FFPROBE_PATH', '').strip()
    if env_p and os.path.isfile(env_p):
        return env_p
    sys_p = shutil.which('ffprobe')
    if sys_p:
        return sys_p
    sib = os.path.join(os.path.dirname(ffmpeg_bin), 'ffprobe.exe' if os.name == 'nt' else 'ffprobe')
    if os.path.isfile(sib):
        return sib
    return None


FFMPEG_BIN, FFMPEG_SRC = resolve_ffmpeg()
FFPROBE_BIN = resolve_ffprobe(FFMPEG_BIN)


def probe_dur(path):
    """不硬依赖 ffprobe：WAV 直接用标准库 wave 精算，其他格式优先 ffprobe，缺失时回退 ffmpeg -i 解析。"""
    if path.lower().endswith('.wav') and os.path.isfile(path):
        try:
            with wave.open(path, 'rb') as wf:
                fr = wf.getframerate()
                if fr > 0:
                    return wf.getnframes() / float(fr)
        except Exception:
            pass
    if FFPROBE_BIN:
        try:
            out = subprocess.check_output([
                FFPROBE_BIN, '-v', 'error', '-show_entries', 'format=duration',
                '-of', 'default=noprint_wrappers=1:nokey=1', path
            ], text=True).strip()
            if out:
                return float(out)
        except Exception:
            pass
    proc = subprocess.run([FFMPEG_BIN, '-hide_banner', '-i', path], capture_output=True, text=True)
    m = re.search(r'Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)', proc.stderr or '')
    if m:
        return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))
    raise RuntimeError(f'无法读取音频时长: {path}')


def load_wav_mono(path):
    raw = subprocess.check_output([
        FFMPEG_BIN, '-v', 'error', '-i', path,
        '-f', 'f32le', '-acodec', 'pcm_f32le', '-ac', '1', '-ar', str(SR), 'pipe:1'
    ])
    return np.frombuffer(raw, dtype=np.float32).copy()


def load_wav_stereo(path):
    raw = subprocess.check_output([
        FFMPEG_BIN, '-v', 'error', '-i', path,
        '-f', 'f32le', '-acodec', 'pcm_f32le', '-ac', '2', '-ar', str(SR), 'pipe:1'
    ])
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()


def write_wav_stereo(path, arr):
    arr = np.clip(arr, -0.99, 0.99)
    pcm = (arr * 32767.0).astype(np.int16)
    with wave.open(path, 'wb') as wf:
        wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def bandpass(sig, lo, hi):
    try:
        from scipy.signal import butter, filtfilt
        b, a = butter(3, [lo / (SR / 2), hi / (SR / 2)], btype='band')
        return filtfilt(b, a, sig)
    except Exception:
        return sig


def lowpass(sig, hi):
    try:
        from scipy.signal import butter, filtfilt
        b, a = butter(3, hi / (SR / 2), btype='low')
        return filtfilt(b, a, sig)
    except Exception:
        return sig


def sfx_page_flip(dur=0.62, seed=1):
    rng = np.random.default_rng(seed)
    n = int(dur * SR); t = np.linspace(0, dur, n, endpoint=False)
    paper = bandpass(rng.normal(0, 1, n), 850, 4600)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.4
    thump = np.sin(2 * np.pi * 115 * t) * np.exp(-((t - dur * 0.72) ** 2) / (2 * 0.035 ** 2)) * 0.32
    sig = paper * env * 0.26 + thump
    return np.column_stack([sig * 0.95, sig * 1.05])


def sfx_highlighter(dur=0.42, seed=2):
    rng = np.random.default_rng(seed)
    n = int(dur * SR); t = np.linspace(0, dur, n, endpoint=False)
    stroke = bandpass(rng.normal(0, 1, n), 1400, 5600)
    env = np.minimum(1, t / 0.04) * np.minimum(1, (dur - t) / 0.08)
    sig = stroke * env * 0.22
    return np.column_stack([sig, sig])


def sfx_seal_thud(dur=0.55):
    n = int(dur * SR); t = np.linspace(0, dur, n, endpoint=False)
    f = 130 * np.exp(-t * 14) + 52
    ph = 2 * np.pi * np.cumsum(f) / SR
    sig = np.sin(ph) * np.exp(-t * 11) * 0.65 + np.sin(2 * np.pi * 780 * t) * np.exp(-t * 55) * 0.25
    return np.column_stack([sig, sig])


def sfx_braam(dur=2.2):
    n = int(dur * SR); t = np.linspace(0, dur, n, endpoint=False)
    sig = np.zeros(n)
    for freq, amp in [(55.0, 0.55), (82.4, 0.32), (110.0, 0.38), (110.6, 0.30), (164.8, 0.16)]:
        sig += np.tanh(np.sin(2 * np.pi * freq * t) * 2.2) * amp
    sig = lowpass(sig, 620)
    env = np.minimum(1, t / 0.03) * np.exp(-t * 1.05)
    sig = np.tanh(sig * 1.4) * env * 0.55
    return np.column_stack([sig, sig])


def sfx_shimmer_chime(dur=1.4, base_hz=587.33):
    n = int(dur * SR); t = np.linspace(0, dur, n, endpoint=False)
    sig = np.sin(2*np.pi*base_hz*t)*0.5 + np.sin(2*np.pi*base_hz*1.5*t)*0.28 + np.sin(2*np.pi*base_hz*2*t)*0.15
    env = np.minimum(1, t / 0.015) * np.exp(-t * 2.8)
    sig = sig * env * 0.24
    return np.column_stack([sig * 0.9, sig * 1.1])


def synth_fallback_bgm(dur):
    n = int(dur * SR); out = np.zeros((n, 2), dtype=np.float32)
    chords = [[261.63, 329.63, 392.00, 493.88], [220.00, 261.63, 329.63, 392.00],
              [174.61, 220.00, 261.63, 329.63], [196.00, 246.94, 293.66, 392.00]]
    bar, pos, ci = 2.4, 0.0, 0
    while pos < dur:
        ch = chords[ci % len(chords)]
        i0 = int(pos * SR); i1 = min(n, int((pos + bar + 0.6) * SR))
        if i1 <= i0: break
        tt = np.arange(i1 - i0) / SR
        pad = np.zeros(i1 - i0)
        for k, f in enumerate(ch):
            pad += (np.sin(2*np.pi*f*tt) + 0.14*np.sin(4*np.pi*f*tt)*np.exp(-tt*3.5)) * np.minimum(1, tt/0.025) * np.exp(-tt*(0.85+k*0.12)) * 0.18
        bass = np.sin(2*np.pi*(ch[0]/2)*tt) * np.minimum(1, tt/0.02) * np.exp(-tt*1.6) * 0.22
        mix = pad + bass
        out[i0:i1, 0] += mix * 0.96; out[i0:i1, 1] += mix * 1.04
        pos += bar; ci += 1
    out[:, 0] = lowpass(out[:, 0], 3200); out[:, 1] = lowpass(out[:, 1], 3200)
    return out


async def synth_line(text, voice, rate, pitch, out_mp3):
    kwargs = {'text': text, 'voice': voice}
    if rate: kwargs['rate'] = rate
    if pitch: kwargs['pitch'] = pitch
    await edge_tts.Communicate(**kwargs).save(out_mp3)


async def build(script_path, custom_bgm=None):
    script_path = os.path.abspath(script_path)
    proj_dir = os.path.dirname(script_path)
    cfg = json.load(open(script_path, encoding='utf-8-sig'))
    pid = cfg.get('id', 'book-video')
    style = cfg.get('style', 'oriental_scroll')
    voice = cfg.get('voice', 'zh-CN-YunjianNeural')
    lead_in = float(cfg.get('lead_in', 2.2))
    tail = float(cfg.get('tail', 2.2))

    tmp_dir = os.path.join(proj_dir, '.audio_tmp')
    os.makedirs(tmp_dir, exist_ok=True)

    cur = lead_in
    timeline_lines = []
    line_wavs = []
    for idx, l in enumerate(cfg['lines']):
        lid = l.get('id', f'l{idx+1:02d}')
        mp3 = os.path.join(tmp_dir, f'{lid}.mp3')
        await synth_line(l['text'], l.get('voice', voice), l.get('rate', '+0%'), l.get('pitch', '+0Hz'), mp3)
        trimmed = os.path.join(tmp_dir, f'{lid}_trim.wav')
        subprocess.run([
            FFMPEG_BIN, '-y', '-v', 'error', '-i', mp3,
            '-af', 'silenceremove=start_periods=1:start_duration=0.02:start_threshold=-42dB:stop_periods=-1:stop_duration=0.08:stop_threshold=-42dB',
            '-ar', str(SR), '-ac', '1', trimmed
        ], check=True)
        dur = probe_dur(trimmed)
        if dur < 0.25:
            dur = probe_dur(mp3)
            subprocess.run([FFMPEG_BIN, '-y', '-v', 'error', '-i', mp3, '-ar', str(SR), '-ac', '1', trimmed], check=True)
        st, en = round(cur, 3), round(cur + dur, 3)
        timeline_lines.append({
            'id': lid, 'scene': int(l['scene']), 'text': l['text'],
            'start': st, 'end': en, 'dur': round(dur, 3), 'pause': float(l.get('pause', 0.36))
        })
        line_wavs.append((st, trimmed))
        cur = en + float(l.get('pause', 0.36))

    total_dur = round(cur + tail, 3)
    n_tot = int(math.ceil(total_dur * SR))

    dry = np.zeros(n_tot, dtype=np.float32)
    for st, wp in line_wavs:
        arr = load_wav_mono(wp)
        i0 = int(st * SR); i1 = min(n_tot, i0 + len(arr))
        dry[i0:i1] += arr[:i1 - i0]

    dry_wav = os.path.join(tmp_dir, 'voice_dry.wav')
    write_wav_stereo(dry_wav, np.column_stack([dry, dry]))

    eq_mode = cfg.get('voice_eq', 'warm_male')
    eq_map = {
        'trailer_deep': 'highpass=f=70,equalizer=f=135:t=q:w=1.1:g=4.0,equalizer=f=3600:t=q:w=1.8:g=-2.5,equalizer=f=8500:t=q:w=1.2:g=1.5,acompressor=threshold=-18dB:ratio=3:attack=12:release=140:makeup=2,aecho=0.8:0.88:28:0.14',
        'warm_female': 'highpass=f=85,equalizer=f=210:t=q:w=1.2:g=2.2,equalizer=f=4200:t=q:w=1.8:g=-2.8,equalizer=f=9500:t=q:w=1.2:g=1.2,acompressor=threshold=-18dB:ratio=2.4:attack=15:release=160:makeup=1.5,aecho=0.85:0.9:24:0.10',
        'crisp_host': 'highpass=f=80,equalizer=f=170:t=q:w=1.1:g=2.0,equalizer=f=3400:t=q:w=1.8:g=-2.0,equalizer=f=7500:t=q:w=1.4:g=1.6,acompressor=threshold=-17dB:ratio=2.6:attack=10:release=130:makeup=1.8',
        'warm_male': 'highpass=f=75,equalizer=f=155:t=q:w=1.1:g=2.8,equalizer=f=3500:t=q:w=1.8:g=-2.5,equalizer=f=8000:t=q:w=1.3:g=1.2,acompressor=threshold=-18dB:ratio=2.6:attack=12:release=150:makeup=1.8,aecho=0.84:0.88:26:0.12',
    }
    eq_wav = os.path.join(tmp_dir, 'voice_eq.wav')
    subprocess.run([FFMPEG_BIN, '-y', '-v', 'error', '-i', dry_wav, '-af', eq_map.get(eq_mode, eq_map['warm_male']), '-ar', str(SR), '-ac', '2', eq_wav], check=True)
    voice_st = load_wav_stereo(eq_wav)
    voice_st = np.pad(voice_st, ((0, max(0, n_tot - len(voice_st))), (0, 0)))[:n_tot]

    bgm_file = custom_bgm if (custom_bgm and os.path.exists(custom_bgm)) else os.path.join(BGM_DIR, f'{style}.m4a')
    if os.path.exists(bgm_file):
        bgm_source = os.path.basename(bgm_file)
        bgm_cut = os.path.join(tmp_dir, 'bgm_cut.wav')
        subprocess.run([FFMPEG_BIN, '-y', '-v', 'error', '-stream_loop', '-1', '-i', bgm_file, '-t', f'{total_dur:.3f}', '-ar', str(SR), '-ac', '2', bgm_cut], check=True)
        bgm = load_wav_stereo(bgm_cut)
    else:
        bgm_source = 'synth_fallback'
        bgm = synth_fallback_bgm(total_dur)
    bgm = np.pad(bgm, ((0, max(0, n_tot - len(bgm))), (0, 0)))[:n_tot]
    bgm = bgm * (0.14 / (float(np.sqrt(np.mean(bgm ** 2))) + 1e-6))

    voice_env = np.abs(voice_st[:, 0]) + np.abs(voice_st[:, 1])
    win = int(0.18 * SR)
    smooth = np.convolve(voice_env, np.ones(win, dtype=np.float32) / win, mode='same')
    speaking = np.clip((smooth - 0.015) / 0.045, 0.0, 1.0)
    duck = 0.88 - speaking * 0.62
    duck[:min(n_tot, SR)] *= np.linspace(0.25, 1.0, min(n_tot, SR))
    duck[-min(n_tot, int(2.0 * SR)):] *= np.linspace(1.0, 0.0, min(n_tot, int(2.0 * SR)))
    bgm_ducked = bgm * duck[:, None]

    sfx_track = np.zeros((n_tot, 2), dtype=np.float32)
    sfx_events = 0

    def add_sfx(at_sec, sig, gain=1.0):
        nonlocal sfx_events
        i0 = int(at_sec * SR)
        if 0 <= i0 < n_tot:
            i1 = min(n_tot, i0 + len(sig))
            sfx_track[i0:i1] += sig[:i1 - i0] * gain
            sfx_events += 1

    add_sfx(0.50, sfx_page_flip(0.72, seed=11), 0.68)
    seen, scene_starts = {0}, {0: 0.0}
    for l in timeline_lines:
        sc = l['scene']
        if sc not in seen:
            seen.add(sc)
            t_cut = round(max(0.0, l['start'] - 0.25), 3)
            scene_starts[sc] = t_cut
            if style == 'oriental_scroll': add_sfx(t_cut, sfx_page_flip(0.55, seed=20 + sc), 0.55)
            elif style == 'dark_cinema':
                add_sfx(t_cut + 0.12, sfx_braam(1.5) if sc == 2 else sfx_shimmer_chime(1.2, 523.25), 0.52)
            elif style == 'storybook_night':
                add_sfx(t_cut, sfx_page_flip(0.55, seed=40 + sc), 0.48)
                add_sfx(t_cut + 0.12, sfx_shimmer_chime(1.3, 659.25), 0.42)
            else:
                add_sfx(t_cut, sfx_page_flip(0.42, seed=60 + sc), 0.50)
                add_sfx(t_cut + 0.22, sfx_highlighter(0.45, seed=70 + sc), 0.62)

    last_end = timeline_lines[-1]['end']
    if style == 'oriental_scroll': add_sfx(last_end + 0.35, sfx_seal_thud(0.55), 0.78)
    elif style == 'dark_cinema': add_sfx(last_end + 0.60, sfx_braam(2.2), 0.82)
    elif style == 'storybook_night': add_sfx(last_end + 0.25, sfx_shimmer_chime(1.8, 783.99), 0.55)
    else: add_sfx(last_end + 0.20, sfx_highlighter(0.48, seed=99), 0.68)

    mix_raw = os.path.join(tmp_dir, 'mix_raw.wav')
    write_wav_stereo(mix_raw, voice_st * 0.92 + bgm_ducked * 0.85 + sfx_track * 0.75)
    final_m4a = os.path.join(proj_dir, 'final_mix.m4a')
    subprocess.run([
        FFMPEG_BIN, '-y', '-v', 'error', '-i', mix_raw,
        '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11',
        '-ar', '48000', '-ac', '2', '-c:a', 'aac', '-b:a', '192k', final_m4a
    ], check=True)
    measured_audio_dur = round(probe_dur(final_m4a), 3)

    tl = {
        'id': pid, 'title': cfg['title'], 'subtitle': cfg.get('subtitle', ''),
        'style': style, 'aspect': cfg.get('aspect', '16:9'),
        'duration': total_dur, 'measured_audio_duration': measured_audio_dur,
        'lead_in': lead_in, 'scene_starts': scene_starts,
        'lines': timeline_lines, 'audio_file': final_m4a,
        'audio_meta': {
            'ffmpeg_source': FFMPEG_SRC,
            'bgm_source': bgm_source,
            'sfx_events': sfx_events,
            'target_loudnorm': 'loudnorm=I=-16:TP=-1.5:LRA=11 (filter config; not ebur128-measured)',
        },
    }
    tl_json = os.path.join(proj_dir, 'timeline.json')
    with open(tl_json, 'w', encoding='utf-8') as f:
        json.dump(tl, f, ensure_ascii=False, indent=2)
    print(f"[AUDIO OK] {pid} ({style}) | dur={total_dur:.2f}s (m4a={measured_audio_dur:.2f}s) | lines={len(timeline_lines)} | scenes={scene_starts} | bgm={bgm_source} | sfx={sfx_events} | ffmpeg={FFMPEG_SRC} | {final_m4a}")
    if total_dur < 32.0 or total_dur > 55.0:
        print(f"[DURATION WARN] 实测时长 {total_dur:.2f}s 超出推荐标准区间 32–55s。请增减台词/调整 pause 后重跑 build_audio.py，或在最终交付报告中如实标注实测时长（不得写成“落在 32–55s 区间内”）。")


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('script_json')
    ap.add_argument('--bgm', default=None)
    args = ap.parse_args()
    asyncio.run(build(args.script_json, args.bgm))
