#!/usr/bin/env node
/**
 * BookCinema Skill 通用零依赖 1080p 渲染器 (Node 22+ 原生 WebSocket + Chrome CDP)
 * 用法：
 *   node render_cinema.mjs <project/scene.html> [--stills 2.5,12.0,25.0] [--fps 30] [--workers 2] [--out out.mp4]
 *
 * 特性：
 * - 自动双根挂载：/skill/* 指向本 Skill 目录（免拷贝引擎！），/* 指向项目目录（自动读 ./timeline.json）
 * - 自动扫描全片唯一字符并强制锁死所有 WebFont unicode-range 分片 + 全时间轴预热，100% 根除前期文字闪烁
 * - 低内存安全模式（默认 workers=2 + FFmpeg 限线程），输出 H.264 CRF 18 + 48kHz 立体声 AAC + _cover.jpg
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const skillRoot = path.dirname(path.dirname(__filename));

const args = process.argv.slice(2);
const htmlArg = args.find((a) => !a.startsWith('--'));
if (!htmlArg) {
  console.error('Usage: node render_cinema.mjs <scene.html> [--stills 2.5,12.0] [--fps 30] [--workers 2] [--out out.mp4]');
  process.exit(1);
}
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const htmlPath = path.resolve(htmlArg);
const projDir = path.dirname(htmlPath);
const fps = Number(opt('fps', '30'));
const workers = Number(opt('workers', '2'));
const stillsArg = opt('stills', null);
const outArg = opt('out', null);

const tlPath = opt('timeline', path.join(projDir, 'timeline.json'));
if (!fs.existsSync(tlPath)) {
  console.error('Missing timeline.json:', tlPath, '\nRun build_audio.py first.');
  process.exit(1);
}
const tl = JSON.parse(fs.readFileSync(tlPath, 'utf8').replace(/^\uFEFF/, ''));
const slug = tl.id || path.basename(htmlPath, '.html');
const isPortrait = tl.aspect === '9:16';
const W = isPortrait ? 1080 : 1920;
const H = isPortrait ? 1920 : 1080;
const duration = Number(tl.duration);
const totalFrames = Math.ceil(duration * fps);
const audioFile = path.isAbsolute(tl.audio_file) ? tl.audio_file : path.join(projDir, tl.audio_file);

const htmlSrc = fs.readFileSync(htmlPath, 'utf8');
// 剥离 JS 注释，只采集字幕 timeline.json + 代码字符串字面量中真正会上屏的唯一字符（避免把中文注释也拉进 unicode-range 导致多下上百个分片！）
const strippedSrc = htmlSrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const literalStrings = (strippedSrc.match(/(['"`])(?:\\.|(?!\1)[^\\\r\n])*\1/g) || []).join('');
const allSceneChars = [...new Set(
  (literalStrings + JSON.stringify(tl)).match(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef0-9A-Za-z—·：《》，。！？、\-+/%]/g) || []
)].join('');

const reviewDir = path.join(projDir, 'review');
fs.mkdirSync(reviewDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let fp;
  if (urlPath.startsWith('/skill/')) {
    fp = path.join(skillRoot, urlPath.slice('/skill/'.length));
    if (!fp.startsWith(skillRoot)) { res.writeHead(403); res.end('Forbidden'); return; }
  } else {
    fp = path.join(projDir, urlPath.replace(/^\/+/, ''));
    if (!fp.startsWith(projDir)) { res.writeHead(403); res.end('Forbidden'); return; }
  }
  if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
    res.writeHead(404); res.end('Not found: ' + urlPath); return;
  }
  const ext = path.extname(fp).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const pageUrl = `http://127.0.0.1:${port}/${encodeURIComponent(path.basename(htmlPath))}?render=1`;

function findChrome() {
  const cands = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  for (const c of cands) if (fs.existsSync(c)) return c;
  throw new Error('Chrome/Edge not found');
}

const userDataDir = path.join(projDir, '.chrome_tmp_' + Date.now());
fs.mkdirSync(userDataDir, { recursive: true });
const chromeProc = spawn(findChrome(), [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${userDataDir}`,
  '--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist',
  '--disable-gpu-sandbox', '--no-sandbox', '--disable-dev-shm-usage',
  '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', '--mute-audio',
  `--window-size=${W},${H}`, 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });

const wsUrl = await new Promise((resolve, reject) => {
  let buf = '';
  const timer = setTimeout(() => reject(new Error('Chrome CDP timeout')), 15000);
  chromeProc.stderr.on('data', (chunk) => {
    buf += chunk.toString();
    const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
    if (m) { clearTimeout(timer); resolve(m[1]); }
  });
  chromeProc.on('exit', (code) => { clearTimeout(timer); reject(new Error('Chrome exited ' + code)); });
});
const cdpPort = Number(new URL(wsUrl).port);

class CDPClient {
  constructor(url) {
    this.ws = new WebSocket(url); this.id = 0; this.pending = new Map();
    this.ready = new Promise((res, rej) => { this.ws.addEventListener('open', res); this.ws.addEventListener('error', rej); });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej, timer } = this.pending.get(msg.id);
        clearTimeout(timer); this.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message)); else res(msg.result);
      }
    });
    this.ws.addEventListener('close', () => {
      for (const { rej, timer } of this.pending.values()) { clearTimeout(timer); rej(new Error('CDP WebSocket closed')); }
      this.pending.clear();
    });
  }
  async send(method, params = {}, timeoutMs = 60000) {
    await this.ready;
    const id = ++this.id;
    return new Promise((res, rej) => {
      const timer = setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); rej(new Error(`CDP timeout: ${method}`)); } }, timeoutMs);
      this.pending.set(id, { res, rej, timer });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() { try { this.ws.close(); } catch (_) {} }
}

async function openRenderPage() {
  const r = await fetch(`http://127.0.0.1:${cdpPort}/json/new?about:blank`, { method: 'PUT' });
  const info = await r.json();
  const cdp = new CDPClient(info.webSocketDebuggerUrl);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: pageUrl });
  for (let k = 0; k < 250; k++) {
    const ev = await cdp.send('Runtime.evaluate', {
      expression: 'window.__BOOK_READY === true ? "OK" : (window.__BOOK_ERR || "WAIT")',
      returnByValue: true,
    });
    const val = ev?.result?.value;
    if (val === 'OK') break;
    if (val && val !== 'WAIT') throw new Error('Page error: ' + val);
    await new Promise((r2) => setTimeout(r2, 100));
  }
  // 强制预加载并锁死全片上屏唯一字符对应的 WebFont unicode-range 分片 + 全时间轴预热（带 22s 软超时防 CDN 卡死）！
  const fontEv = await cdp.send('Runtime.evaluate', {
    awaitPromise: true,
    expression: `(async () => {
      const sample = ${JSON.stringify(allSceneChars)};
      const combos = new Set();
      for (const ff of document.fonts) combos.add(ff.style + ' ' + ff.weight + ' 48px ' + ff.family);
      const timeout = (ms) => new Promise((r) => setTimeout(r, ms));
      await Promise.race([
        Promise.allSettled([...combos].map((spec) => document.fonts.load(spec, sample))),
        timeout(22000),
      ]);
      await Promise.race([document.fonts.ready, timeout(4000)]);
      for (let t = 0; t <= ${duration.toFixed(2)}; t += 1.5) await window.renderFrame(t);
      const loading = [...document.fonts].filter((f) => f.status === 'loading');
      if (loading.length) await Promise.race([Promise.allSettled(loading.map((f) => f.loaded)), timeout(8000)]);
      await Promise.race([document.fonts.ready, timeout(3000)]);
      await window.renderFrame(0);
      return [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family + ':' + f.weight))].join(', ');
    })()`,
    returnByValue: true,
  }, 60000);
  cdp.__loadedFonts = fontEv?.result?.value || 'default';
  return cdp;
}

async function grabFrame(cdp, tSec, quality = 94) {
  const q = Number((quality / 100).toFixed(2));
  const ev = await cdp.send('Runtime.evaluate', {
    awaitPromise: true,
    expression: `(async () => {
      await window.renderFrame(${tSec.toFixed(5)});
      const cv = document.getElementById('stage');
      if (cv && cv.toDataURL) { const u = cv.toDataURL('image/jpeg', ${q}); return u.slice(u.indexOf(',') + 1); }
      return null;
    })()`,
    returnByValue: true,
  });
  if (ev?.exceptionDetails) throw new Error('renderFrame JS exception: ' + JSON.stringify(ev.exceptionDetails));
  return Buffer.from(ev.result.value, 'base64');
}

try {
  if (stillsArg) {
    const times = stillsArg.split(',').map(Number).filter((n) => !Number.isNaN(n));
    const cdp = await openRenderPage();
    console.log(`[${slug}] Fonts: ${cdp.__loadedFonts}`);
    for (const t of times) {
      const buf = await grabFrame(cdp, t, 96);
      const fp = path.join(reviewDir, `still-${t.toFixed(2)}.jpg`);
      fs.writeFileSync(fp, buf);
      console.log('STILL:', fp);
    }
    cdp.close();
  } else {
    const t0 = Date.now();
    const pages = [];
    for (let i = 0; i < workers; i++) pages.push(await openRenderPage());
    console.log(`[${slug}] Fonts: ${pages[0].__loadedFonts} | ${W}x${H}@${fps}fps | ${totalFrames} frames | workers=${workers}`);

    const covEval = await pages[0].send('Runtime.evaluate', { expression: 'window.__COVER_TIME ?? 4.0', returnByValue: true });
    const covPath = path.join(projDir, `${slug}_cover.jpg`);
    fs.writeFileSync(covPath, await grabFrame(pages[0], Number(covEval?.result?.value ?? 4.0), 96));

    const outMp4 = outArg ? path.resolve(outArg) : path.join(projDir, `${slug}.mp4`);
    const ff = spawn('ffmpeg', [
      '-y', '-v', 'error', '-threads', '6', '-filter_threads', '4',
      '-f', 'image2pipe', '-vcodec', 'mjpeg', '-r', String(fps), '-i', 'pipe:0',
      '-i', audioFile, '-map', '0:v:0', '-map', '1:a:0',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-threads', '8',
      '-c:a', 'aac', '-ar', '48000', '-ac', '2', '-b:a', '192k', '-movflags', '+faststart', '-shortest',
      outMp4,
    ], { stdio: ['pipe', 'inherit', 'inherit'] });

    const batchSize = Math.max(2, workers * 2);
    let done = 0;
    for (let base = 0; base < totalFrames; base += batchSize) {
      const end = Math.min(totalFrames, base + batchSize);
      const buckets = Array.from({ length: workers }, () => []);
      for (let f = base; f < end; f++) buckets[(f - base) % workers].push(f);
      const results = new Map();
      await Promise.all(buckets.map(async (bkt, wi) => {
        for (const f of bkt) results.set(f, await grabFrame(pages[wi], f / fps, 94));
      }));
      for (let f = base; f < end; f++) {
        if (!ff.stdin.write(results.get(f))) await new Promise((r2) => ff.stdin.once('drain', r2));
        done++;
      }
      if (done % (batchSize * 15) === 0 || done === totalFrames) {
        console.log(`[${slug}] ${Math.round(done / totalFrames * 100)}% (${done}/${totalFrames} frames)`);
      }
    }
    ff.stdin.end();
    await new Promise((res, rej) => ff.on('exit', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exit ' + c)))));
    pages.forEach((p) => p.close());
    console.log(`DONE: ${outMp4} (${duration.toFixed(2)}s, ${W}x${H}@${fps}fps, rendered in ${((Date.now() - t0) / 1000).toFixed(1)}s) | cover: ${covPath}`);
  }
} finally {
  try { chromeProc.kill(); } catch (_) {}
  try { server.close(); } catch (_) {}
  setTimeout(() => { try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch (_) {} process.exit(0); }, 400);
}
