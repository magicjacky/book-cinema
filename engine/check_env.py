#!/usr/bin/env python3
"""
BookCinema Skill 环境预检脚本（零 npm 依赖）
用法：
  python -X utf8 engine/check_env.py [--json] [--probe-browser]
"""
import argparse, glob, importlib.util, json, os, platform, shutil, subprocess, sys

SKILL_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REQ_FILE = os.path.join(SKILL_ROOT, 'requirements.txt')
RENDERER_FILE = os.path.join(SKILL_ROOT, 'engine', 'render_cinema.mjs')


def resolve_ffmpeg():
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
    return None, None


def find_browsers():
    cands = []
    seen = set()

    def add(p, tag):
        if not p:
            return
        ap = os.path.abspath(p)
        key = ap.lower() if os.name == 'nt' else ap
        if key not in seen and os.path.isfile(ap):
            seen.add(key)
            cands.append({'path': ap, 'source': tag})

    add(os.environ.get('CHROME_PATH', '').strip(), 'env:CHROME_PATH')

    home = os.path.expanduser('~')
    local_app = os.environ.get('LOCALAPPDATA', '')
    if os.name == 'nt':
        add(r'C:\Program Files\Google\Chrome\Application\chrome.exe', 'chrome:system')
        add(r'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe', 'chrome:system-x86')
        if local_app:
            add(os.path.join(local_app, r'Google\Chrome\Application\chrome.exe'), 'chrome:user')
            add(os.path.join(local_app, r'Chromium\Application\chrome.exe'), 'chromium:user')
    elif sys.platform == 'darwin':
        add('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'chrome:mac')
        add('/Applications/Chromium.app/Contents/MacOS/Chromium', 'chromium:mac')
        add('/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', 'edge:mac')
    else:
        for p in ('/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium'):
            add(p, 'chrome:linux')

    # Playwright & Puppeteer 缓存浏览器（免系统安装、无 Windows Edge 启动器脱离问题）
    pw_roots = [os.environ.get('PLAYWRIGHT_BROWSERS_PATH', '')]
    if os.name == 'nt' and local_app:
        pw_roots.append(os.path.join(local_app, 'ms-playwright'))
    pw_roots.append(os.path.join(home, '.cache', 'ms-playwright'))
    pw_roots.append(os.path.join(home, 'Library', 'Caches', 'ms-playwright'))
    pw_patterns = [
        'chromium-*/chrome-win/chrome.exe',
        'chromium-*/chrome-win64/chrome.exe',
        'chromium_headless_shell-*/chrome-win/headless_shell.exe',
        'chromium_headless_shell-*/chrome-headless-shell-win64/chrome-headless-shell.exe',
        'chromium-*/chrome-linux/chrome',
        'chromium-*/chrome-linux64/chrome',
        'chromium_headless_shell-*/chrome-linux/headless_shell',
        'chromium-*/chrome-mac*/Chromium.app/Contents/MacOS/Chromium',
    ]
    for root in [r for r in pw_roots if r and os.path.isdir(r)]:
        for pat in pw_patterns:
            for hit in sorted(glob.glob(os.path.join(root, pat)), reverse=True):
                add(hit, 'playwright:cache')

    pup_root = os.path.join(home, '.cache', 'puppeteer')
    if os.path.isdir(pup_root):
        for pat in ('chrome/*/chrome-win*/chrome.exe', 'chrome/*/chrome-linux*/chrome', 'chrome/*/chrome-mac*/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'):
            for hit in sorted(glob.glob(os.path.join(pup_root, pat)), reverse=True):
                add(hit, 'puppeteer:cache')

    for cmd in ('google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome', 'msedge'):
        w = shutil.which(cmd)
        if w:
            add(w, f'PATH:{cmd}')

    if os.name == 'nt':
        add(r'C:\Program Files\Microsoft\Edge\Application\msedge.exe', 'edge:system')
        add(r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', 'edge:system-x86')
        if local_app:
            add(os.path.join(local_app, r'Microsoft\Edge\Application\msedge.exe'), 'edge:user')

    return cands


def check_node():
    node_bin = shutil.which('node')
    if not node_bin:
        return {'ok': False, 'path': None, 'version': None, 'major': 0}
    try:
        out = subprocess.check_output([node_bin, '-v'], text=True, timeout=10).strip()
        major = int(out.lstrip('v').split('.')[0])
        return {'ok': major >= 22, 'path': node_bin, 'version': out, 'major': major}
    except Exception as e:
        return {'ok': False, 'path': node_bin, 'version': str(e), 'major': 0}


def main():
    ap = argparse.ArgumentParser(description='BookCinema 零 npm 环境预检工具')
    ap.add_argument('--json', action='store_true', help='以 JSON 输出检查结果')
    ap.add_argument('--probe-browser', action='store_true', help='实际拉起无头浏览器验证 CDP 连通性')
    args = ap.parse_args()

    py_pkgs = {}
    for mod, pip_name in [('edge_tts', 'edge-tts'), ('numpy', 'numpy'), ('scipy', 'scipy'), ('PIL', 'pillow'), ('imageio_ffmpeg', 'imageio-ffmpeg')]:
        py_pkgs[pip_name] = bool(importlib.util.find_spec(mod))

    ffmpeg_path, ffmpeg_src = resolve_ffmpeg()
    node_info = check_node()
    browsers = find_browsers()

    probe_result = None
    if args.probe_browser and node_info['ok'] and os.path.isfile(RENDERER_FILE):
        proc = subprocess.run([node_info['path'], RENDERER_FILE, '--probe'], capture_output=True, text=True, timeout=45)
        probe_result = {
            'ok': proc.returncode == 0,
            'stdout': proc.stdout.strip(),
            'stderr': proc.stderr.strip(),
        }

    missing_py = [k for k, ok in py_pkgs.items() if not ok]
    all_ok = (
        all(py_pkgs[k] for k in ('edge-tts', 'numpy', 'scipy', 'pillow'))
        and bool(ffmpeg_path)
        and node_info['ok']
        and bool(browsers)
        and (probe_result['ok'] if probe_result is not None else True)
    )

    report = {
        'ok': all_ok,
        'platform': platform.platform(),
        'python': sys.version.split()[0],
        'python_packages': py_pkgs,
        'ffmpeg': {'ok': bool(ffmpeg_path), 'path': ffmpeg_path, 'source': ffmpeg_src},
        'node': node_info,
        'browsers': browsers,
        'browser_probe': probe_result,
    }

    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
        sys.exit(0 if all_ok else 1)

    print('=== BookCinema 环境自检报告（零 npm 模式）===')
    print(f"Python : {report['python']} ({sys.executable})")
    print(f"Py依赖 : " + ', '.join(f"{k}={'OK' if v else 'MISSING'}" for k, v in py_pkgs.items()))
    print(f"FFmpeg : {'OK (' + ffmpeg_src + ') -> ' + ffmpeg_path if ffmpeg_path else 'MISSING'}")
    print(f"Node   : {'OK ' + str(node_info['version']) if node_info['ok'] else 'MISSING/OLD (' + str(node_info['version']) + ', 需 >=22)'}")
    if browsers:
        print(f"浏览器 : 找到 {len(browsers)} 个候选，首选 [{browsers[0]['source']}] {browsers[0]['path']}")
    else:
        print('浏览器 : MISSING（未找到 Chrome / Chromium / Edge）')
    if probe_result is not None:
        print(f"CDP探活: {'OK' if probe_result['ok'] else 'FAILED'}")
        if probe_result['stdout']:
            print('  ' + probe_result['stdout'].replace('\n', '\n  '))
        if not probe_result['ok'] and probe_result['stderr']:
            print('  ERR: ' + probe_result['stderr'].replace('\n', '\n  '))

    if not all_ok:
        print('\n--- 缺失项修复引导（严禁使用 npm install）---')
        if missing_py or not ffmpeg_path:
            print(f'1. Python 依赖与内置 FFmpeg 一键安装（推荐，零外网超时）：')
            print(f'   python -m pip install -r "{REQ_FILE}"')
            print('   （若需系统级 FFmpeg：Windows 用 winget install Gyan.FFmpeg；macOS 用 brew install ffmpeg；Ubuntu/Debian 用 sudo apt-get install -y ffmpeg；或设置环境变量 FFMPEG_PATH）')
        if not node_info['ok']:
            print('2. Node.js 需 >= 22（内置 WebSocket）：Windows 用 winget install OpenJS.NodeJS.LTS；macOS 用 brew install node@22；Linux 用 nvm install 22')
        if not browsers or (probe_result is not None and not probe_result['ok']):
            print('3. 浏览器缺失或启动失败（零 npm 方案）：')
            print('   python -m pip install playwright && python -m playwright install chromium')
            print('   （也可安装 Google Chrome，或通过环境变量 CHROME_PATH 指定任意 Chrome/Chromium/Edge 绝对路径）')
        sys.exit(1)

    print('\n[ENV OK] 全部前置条件就绪，可开始 Step 1。')
    sys.exit(0)


if __name__ == '__main__':
    main()
