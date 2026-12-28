#!/usr/bin/env node
/**
 * BookCinema Skill 通用零 npm 依赖 1080p 渲染器 (Node 22+ 原生 WebSocket + Chrome/Chromium/Edge CDP)
 * 用法：
 *   node render_cinema.mjs --probe
 *   node render_cinema.mjs <project/scene.html> [--stills 2.5,12.0,25.0] [--fps 30] [--workers 2] [--out out.mp4]
 *
 * v1.0.1 稳定性升级：
 * - 自动解析 ffmpeg：FFMPEG_PATH -> 系统 PATH -> Python imageio-ffmpeg（严禁 npm）
 * - 跨平台浏览器多候选发现（Chrome > Playwright/Puppeteer Chromium > Edge）+ 空闲固定端口 CDP 轮询
 * - 兼容 Windows Edge 启动器脱离退出（exit 0 后仍继续探测 CDP 端口）+ GPU/SwiftShader/旧版 Headless 三档自动回退
 * - 实时捕获页面未处理 JS 异常与 console.error，1 秒定位报错行号
 * - 成片结束后自动通过 ffmpeg 实测输出分辨率、帧率、编码、音频采样率、时长与文件大小
 */
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const skillRoot = path.dirname(path.dirname(__filename));
const reqFile = path.join(skillRoot, 'requirements.txt');

if (typeof WebSocket === 'undefined') {
  console.error('Node.js 22+ is required (built-in WebSocket missing). Current:', process.version);
  process.exit(1);
}

const args = process.argv.slice(2);
const isProbe = args.includes('--probe');
const htmlArg = args.find((a) => !a.startsWith('--'));

if (!isProbe && !htmlArg) {
  console.error('Usage: node render_cinema.mjs <scene.html> [--stills 2.5,12.0] [--fps 30] [--workers 2] [--out out.mp4]');
  console.error('   or: node render_cinema.mjs --probe');
  process.exit(1);
}

const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };

function resolveFfmpeg() {
  const envPath = (process.env.FFMPEG_PATH || '').trim();
  if (envPath && fs.existsSync(envPath)) return { bin: envPath, source: 'env:FFMPEG_PATH' };

  const sysCheck = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore', timeout: 5000 });
  if (sysCheck.status === 0) return { bin: 'ffmpeg', source: 'system:PATH' };

  const pyBins = process.platform === 'win32' ? ['py', 'python', 'python3'] : ['python3', 'python'];
  for (const py of pyBins) {
    const pyArgs = py === 'py'
      ? ['-3', '-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())']
      : ['-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'];
    const r = spawnSync(py, pyArgs, { encoding: 'utf8', timeout: 8000 });
    if (r.status === 0) {
      const p = (r.stdout || '').trim().split(/\r?\n/).pop();
      if (p && fs.existsSync(p)) return { bin: p, source: 'python:imageio-ffmpeg' };
    }
  }
  return null;
}

function scanPlaywrightBrowsers(roots) {
  const hits = [];
  const subRel = [
    ['chrome-win', 'chrome.exe'],
    ['chrome-win64', 'chrome.exe'],
    ['chrome-win', 'headless_shell.exe'],
    ['chrome-headless-shell-win64', 'chrome-headless-shell.exe'],
    ['chrome-linux', 'chrome'],
    ['chrome-linux64', 'chrome'],
    ['chrome-linux', 'headless_shell'],
    ['chrome-headless-shell-linux64', 'chrome-headless-shell'],
    ['chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'],
    ['chrome-mac-arm64', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'],
  ];
  for (const root of roots) {
    if (!root || !fs.existsSync(root)) continue;
    let dirs = [];
    try { dirs = fs.readdirSync(root).filter((d) => /^chromium/i.test(d)).sort().reverse(); } catch (_) {}
    for (const d of dirs) {
      for (const rel of subRel) {
        const fp = path.join(root, d, ...rel);
        if (fs.existsSync(fp)) hits.push({ bin: fp, source: 'playwright:cache' });
      }
    }
  }
  return hits;
}

function whichAll(cmd) {
  const tool = process.platform === 'win32' ? 'where' : 'which';
  const r = spawnSync(tool, [cmd], { encoding: 'utf8', timeout: 4000 });
  if (r.status !== 0 || !r.stdout) return [];
  return r.stdout.split(/\r?\n/).map((s) => s.trim()).filter((p) => p && fs.existsSync(p));
}

function findBrowsers() {
  const out = [];
  const seen = new Set();
  const add = (bin, source) => {
    if (!bin) return;
    const ap = path.resolve(bin);
    const key = process.platform === 'win32' ? ap.toLowerCase() : ap;
    if (!seen.has(key) && fs.existsSync(ap)) {
      seen.add(key);
      out.push({ bin: ap, source });
    }
  };

  add((process.env.CHROME_PATH || '').trim(), 'env:CHROME_PATH');

  const home = os.homedir();
  const localApp = process.env.LOCALAPPDATA || '';
  if (process.platform === 'win32') {
    add('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'chrome:system');
    add('C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe', 'chrome:system-x86');
    if (localApp) {
      add(path.join(localApp, 'Google', 'Chrome', 'Application', 'chrome.exe'), 'chrome:user');
      add(path.join(localApp, 'Chromium', 'Application', 'chrome.exe'), 'chromium:user');
    }
  } else if (process.platform === 'darwin') {
    add('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'chrome:mac');
    add('/Applications/Chromium.app/Contents/MacOS/Chromium', 'chromium:mac');
    add('/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', 'edge:mac');
  } else {
    for (const p of ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium']) {
      add(p, 'chrome:linux');
    }
  }

  const pwRoots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    localApp ? path.join(localApp, 'ms-playwright') : null,
    path.join(home, '.cache', 'ms-playwright'),
    path.join(home, 'Library', 'Caches', 'ms-playwright'),
  ];
  for (const h of scanPlaywrightBrowsers(pwRoots)) add(h.bin, h.source);

  for (const cmd of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome']) {
    for (const p of whichAll(cmd)) add(p, 'PATH:' + cmd);
  }

  if (process.platform === 'win32') {
    add('C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe', 'edge:system');
    add('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'edge:system-x86');
    if (localApp) add(path.join(localApp, 'Microsoft', 'Edge', 'Application', 'msedge.exe'), 'edge:user');
  }
  for (const p of whichAll('msedge')) add(p, 'PATH:msedge');

  return out;
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.unref();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
  });
}

async function pollCdpEndpoint(cdpPort, userDataDir) {
  try {
    const r = await fetch(`http://127.0.0.1:${cdpPort}/json/version`, { signal: AbortSignal.timeout(900) });
    if (r.ok) {
      const j = await r.json();
      if (j && j.webSocketDebuggerUrl) return { wsUrl: j.webSocketDebuggerUrl, cdpPort };
    }
  } catch (_) {}
  try {
    const activePortFile = path.join(userDataDir, 'DevToolsActivePort');
    if (fs.existsSync(activePortFile)) {
      const lines = fs.readFileSync(activePortFile, 'utf8').trim().split(/\r?\n/);
      const filePort = Number(lines[0]);
      const wsPath = lines[1];
      if (filePort && wsPath) {
        const r = await fetch(`http://127.0.0.1:${filePort}/json/version`, { signal: AbortSignal.timeout(900) });
        if (r.ok) {
          const j = await r.json();
          return { wsUrl: j.webSocketDebuggerUrl || `ws://127.0.0.1:${filePort}${wsPath}`, cdpPort: filePort };
        }
      }
    }
  } catch (_) {}
  return null;
}

async function launchSingleAttempt(browserBin, W, H, mode) {
  const cdpPort = await getFreePort();
  const userDataDir = path.join(os.tmpdir(), `bc_cdp_${process.pid}_${Date.now()}_${Math.floor(Math.random() * 1000)}`);
  fs.mkdirSync(userDataDir, { recursive: true });

  const commonFlags = [
    `--remote-debugging-port=${cdpPort}`,
    '--remote-debugging-address=127.0.0.1',
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-extensions',
    '--disable-sync',
    '--disable-features=msEdgeStartupBoost,Translate',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--autoplay-policy=no-user-gesture-required',
    '--hide-scrollbars',
    '--mute-audio',
    `--window-size=${W},${H}`,
  ];
  const launchArgs = [...mode.flags, ...commonFlags, 'about:blank'];
  const proc = spawn(browserBin, launchArgs, { stdio: ['ignore', 'pipe', 'pipe'] });

  let stderrBuf = '';
  let stderrWs = null;
  let exited = false;
  let exitCode = null;
  let exitTime = 0;

  proc.stderr.on('data', (chunk) => {
    stderrBuf += chunk.toString();
    const m = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
    if (m) stderrWs = m[1];
  });
  proc.on('error', (err) => {
    stderrBuf += '\nSPAWN_ERROR: ' + err.message;
    exited = true;
    exitCode = -1;
    exitTime = Date.now();
  });
  proc.on('exit', (code) => {
    exited = true;
    exitCode = code;
    exitTime = Date.now();
  });

  const startMs = Date.now();
  const maxWaitMs = 15000;
  try {
    while (Date.now() - startMs < maxWaitMs) {
      if (stderrWs) {
        const portFromWs = Number(new URL(stderrWs).port) || cdpPort;
        return { proc, wsUrl: stderrWs, cdpPort: portFromWs, userDataDir, mode: mode.name, bin: browserBin };
      }
      const polled = await pollCdpEndpoint(cdpPort, userDataDir);
      if (polled) {
        return { proc, wsUrl: polled.wsUrl, cdpPort: polled.cdpPort, userDataDir, mode: mode.name, bin: browserBin };
      }
      if (exited) {
        // Windows msedge.exe 启动器有时以 exit 0 脱离并由后台子进程监听 cdpPort：多给 3 秒轮询确认
        const graceMs = exitCode === 0 ? 3200 : 400;
        if (Date.now() - exitTime > graceMs) {
          throw new Error(`exited(${exitCode}) ${stderrBuf.trim().slice(0, 260)}`);
        }
      }
      await new Promise((r) => setTimeout(r, 220));
    }
    throw new Error(`CDP timeout after ${maxWaitMs}ms ${stderrBuf.trim().slice(0, 260)}`);
  } catch (err) {
    try { proc.kill(); } catch (_) {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 }); } catch (_) {}
    throw err;
  }
}

async function launchBrowserWithFallback(W, H) {
  const browsers = findBrowsers();
  if (!browsers.length) {
    throw new Error(
      '未找到可用浏览器（Chrome / Chromium / Edge）！请任选以下零 npm 方案之一：\n' +
      '  1. 推荐（自动下载免配置 Chromium）：python -m pip install playwright && python -m playwright install chromium\n' +
      '  2. 安装 Google Chrome 或 Microsoft Edge\n' +
      '  3. 设置环境变量 CHROME_PATH=<浏览器可执行文件绝对路径>'
    );
  }

  const modes = process.platform === 'win32'
    ? [
        { name: 'win-angle-d3d11', flags: ['--headless=new', '--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist', '--disable-gpu-sandbox'] },
        { name: 'software-swiftshader', flags: ['--headless=new', '--disable-gpu', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
        { name: 'legacy-headless', flags: ['--headless', '--disable-gpu'] },
      ]
    : [
        { name: 'software-swiftshader', flags: ['--headless=new', '--disable-gpu', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
        { name: 'legacy-headless', flags: ['--headless', '--disable-gpu'] },
      ];

  const failures = [];
  for (const cand of browsers) {
    const isHeadlessShell = /headless_shell/i.test(path.basename(cand.bin));
    const candModes = isHeadlessShell ? [{ name: 'headless-shell', flags: ['--disable-gpu'] }] : modes;
    for (const mode of candModes) {
      try {
        return await launchSingleAttempt(cand.bin, W, H, mode);
      } catch (e) {
        failures.push(`- [${cand.source}] ${cand.bin} (${mode.name}): ${e.message}`);
      }
    }
  }
  throw new Error(
    '所有本机浏览器均启动失败：\n' + failures.join('\n') + '\n\n' +
    '修复引导（零 npm）：\n' +
    '  1. 安装独立的 Playwright Chromium（彻底避开系统 Edge 启动器脱离/权限问题）：\n' +
    '     python -m pip install playwright && python -m playwright install chromium\n' +
    '  2. 或指定已安装的 Chrome 路径：CHROME_PATH="<path-to-chrome>"'
  );
}

class CDPClient {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    this.pageErrors = [];
    this.ready = new Promise((res, rej) => {
      this.ws.addEventListener('open', res);
      this.ws.addEventListener('error', rej);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej, timer } = this.pending.get(msg.id);
        clearTimeout(timer);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params?.exceptionDetails;
        const txt = d?.exception?.description || d?.text || JSON.stringify(d);
        this.pageErrors.push(`JS Exception (line ${d?.lineNumber ?? '?'}): ${txt}`);
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
        const txt = (msg.params.args || []).map((a) => a.description || a.value || '').join(' ');
        if (txt) this.pageErrors.push(`console.error: ${txt}`);
      }
    });
    this.ws.addEventListener('close', () => {
      for (const { rej, timer } of this.pending.values()) {
        clearTimeout(timer);
        rej(new Error('CDP WebSocket closed'));
      }
      this.pending.clear();
    });
  }
  async send(method, params = {}, timeoutMs = 60000) {
    await this.ready;
    const id = ++this.id;
    return new Promise((res, rej) => {
      const timer = setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          rej(new Error(`CDP timeout: ${method}`));
        }
      }, timeoutMs);
      this.pending.set(id, { res, rej, timer });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() { try { this.ws.close(); } catch (_) {} }
}

async function closeBrowserGracefully(browser) {
  if (!browser) return;
  try {
    const bcdp = new CDPClient(browser.wsUrl);
    await bcdp.send('Browser.close', {}, 3000);
    bcdp.close();
  } catch (_) {}
  try { browser.proc.kill(); } catch (_) {}
}

function inspectVideoWithFfmpeg(ffmpegBin, mp4Path) {
  const r = spawnSync(ffmpegBin, ['-hide_banner', '-i', mp4Path], { encoding: 'utf8', timeout: 10000 });
  const text = (r.stderr || '') + '\n' + (r.stdout || '');
  const durM = text.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  const durSec = durM ? (Number(durM[1]) * 3600 + Number(durM[2]) * 60 + Number(durM[3])).toFixed(2) : 'unknown';
  const vLine = (text.match(/Stream #0:0.*Video:[^\r\n]+/) || [''])[0];
  const aLine = (text.match(/Stream #0:1.*Audio:[^\r\n]+/) || [''])[0];
  const sizeMb = (fs.statSync(mp4Path).size / (1024 * 1024)).toFixed(2);
  return { durSec, vLine: vLine.trim(), aLine: aLine.trim(), sizeMb };
}

// --probe 自检模式
if (isProbe) {
  const ff = resolveFfmpeg();
  console.log('FFmpeg:', ff ? `${ff.source} -> ${ff.bin}` : 'MISSING');
  let browser = null;
  try {
    browser = await launchBrowserWithFallback(1280, 720);
    console.log(`Browser: OK (${browser.mode}) -> ${browser.bin} | CDP port=${browser.cdpPort}`);
    process.exitCode = ff ? 0 : 1;
  } catch (e) {
    console.error('Browser: FAILED\n' + e.message);
    process.exitCode = 1;
  } finally {
    await closeBrowserGracefully(browser);
    if (browser?.userDataDir) {
      setTimeout(() => { try { fs.rmSync(browser.userDataDir, { recursive: true, force: true, maxRetries: 4, retryDelay: 200 }); } catch (_) {} }, 350);
    }
  }
  process.exit(process.exitCode || 0);
}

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

let ffmpegInfo = null;
if (!stillsArg) {
  ffmpegInfo = resolveFfmpeg();
  if (!ffmpegInfo) {
    console.error(
      'FFmpeg 未找到，无法合成 MP4！请任选以下零 npm 方案之一后重试：\n' +
      `  1. 推荐（PyPI 内置静态 ffmpeg）：python -m pip install -r "${reqFile}"\n` +
      '  2. 系统安装：Windows `winget install Gyan.FFmpeg` | macOS `brew install ffmpeg` | Linux `apt-get install -y ffmpeg`\n' +
      '  3. 设置环境变量：FFMPEG_PATH=<ffmpeg绝对路径>\n' +
      '注意：严禁使用 npm install ffmpeg-static。'
    );
    process.exit(1);
  }
}

const htmlSrc = fs.readFileSync(htmlPath, 'utf8');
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

let browser = null;
try {
  browser = await launchBrowserWithFallback(W, H);
  console.log(`[${slug}] Browser: ${browser.mode} (${path.basename(browser.bin)})`);

  async function openRenderPage() {
    let info;
    const r = await fetch(`http://127.0.0.1:${browser.cdpPort}/json/new?about:blank`, { method: 'PUT' });
    if (r.ok) {
      info = await r.json();
    } else {
      const r2 = await fetch(`http://127.0.0.1:${browser.cdpPort}/json/new?about:blank`);
      info = await r2.json();
    }
    const cdp = new CDPClient(info.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `
        window.addEventListener('error', (e) => { window.__BOOK_ERR = (e.message || String(e)) + ' @line ' + e.lineno; });
        window.addEventListener('unhandledrejection', (e) => { window.__BOOK_ERR = 'UnhandledRejection: ' + (e.reason?.stack || e.reason || e); });
      `,
    });
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await cdp.send('Page.navigate', { url: pageUrl });

    let ready = false;
    for (let k = 0; k < 250; k++) {
      if (cdp.pageErrors.length > 0) {
        throw new Error('scene.html runtime error:\n  ' + cdp.pageErrors.join('\n  '));
      }
      const ev = await cdp.send('Runtime.evaluate', {
        expression: 'window.__BOOK_READY === true ? "OK" : (window.__BOOK_ERR || "WAIT")',
        returnByValue: true,
      });
      const val = ev?.result?.value;
      if (val === 'OK') { ready = true; break; }
      if (val && val !== 'WAIT') throw new Error('scene.html error: ' + val);
      await new Promise((r2) => setTimeout(r2, 100));
    }
    if (!ready) {
      throw new Error('Timeout waiting for window.__BOOK_READY === true (请检查 scene.html 是否正确加载 timeline.json 并最终设置 window.__BOOK_READY = true)');
    }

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
    if (fontEv?.exceptionDetails) {
      throw new Error('renderFrame warmup exception: ' + (fontEv.exceptionDetails.exception?.description || JSON.stringify(fontEv.exceptionDetails)));
    }
    cdp.__loadedFonts = fontEv?.result?.value || 'system-fallback';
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
    if (ev?.exceptionDetails) {
      throw new Error('renderFrame JS exception: ' + (ev.exceptionDetails.exception?.description || JSON.stringify(ev.exceptionDetails)));
    }
    if (!ev?.result?.value) {
      throw new Error('Canvas #stage not found or returned empty frame');
    }
    return Buffer.from(ev.result.value, 'base64');
  }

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
    console.log(`[${slug}] Fonts: ${pages[0].__loadedFonts} | ${W}x${H}@${fps}fps | ${totalFrames} frames | workers=${workers} | ffmpeg=${ffmpegInfo.source}`);

    const covEval = await pages[0].send('Runtime.evaluate', { expression: 'window.__COVER_TIME ?? 4.0', returnByValue: true });
    const covPath = path.join(projDir, `${slug}_cover.jpg`);
    fs.writeFileSync(covPath, await grabFrame(pages[0], Number(covEval?.result?.value ?? 4.0), 96));

    const outMp4 = outArg ? path.resolve(outArg) : path.join(projDir, `${slug}.mp4`);
    const ff = spawn(ffmpegInfo.bin, [
      '-y', '-v', 'error', '-threads', '6', '-filter_threads', '4',
      '-f', 'image2pipe', '-vcodec', 'mjpeg', '-r', String(fps), '-i', 'pipe:0',
      '-i', audioFile, '-map', '0:v:0', '-map', '1:a:0',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-vf', 'scale=in_range=full:out_range=tv,format=yuv420p', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-threads', '8',
      '-c:a', 'aac', '-ar', '48000', '-ac', '2', '-b:a', '192k', '-movflags', '+faststart', '-shortest',
      outMp4,
    ], { stdio: ['pipe', 'inherit', 'inherit'] });
    ff.on('error', (err) => { console.error('FFmpeg spawn error:', err.message); });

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

    const meta = inspectVideoWithFfmpeg(ffmpegInfo.bin, outMp4);
    console.log(`DONE: ${outMp4} (${meta.durSec}s, ${meta.sizeMb} MB, rendered in ${((Date.now() - t0) / 1000).toFixed(1)}s) | cover: ${covPath}`);
    console.log(`[VERIFY] Video: ${meta.vLine}`);
    console.log(`[VERIFY] Audio: ${meta.aLine}`);
  }
} finally {
  await closeBrowserGracefully(browser);
  try { server.close(); } catch (_) {}
  if (browser?.userDataDir) {
    setTimeout(() => {
      try { fs.rmSync(browser.userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch (_) {}
    }, 450);
  }
}
