---
name: book-cinema
version: "1.0.1"
display_name: "一本书变电影感骨骼动画"
display_name_en: "BookCinema"
description: "一本书转电影感纯代码多关节骨骼动画视频（零 AI 视频积分、零 npm 依赖）。用户输入任意书名、书籍段落、读书笔记或 PDF/TXT/EPUB 文档时触发，自动完成环境预检、四大差异化风格路由（青绿宋画国风 / 暗黑科幻 3D / 星海童话绘本 / Vox 瑞士职场物理）、32–55 秒短句脚本、Edge-TTS 配音混音、多关节骨骼与电影特效 HTML5 动画编写、关键帧质检与 1080p 防闪烁 MP4 直出。"
description_zh: "给一个书名、读书笔记或 PDF/TXT，零 AI 视频积分、零 npm 依赖，自动匹配 4 大电影级艺术风格与多关节骨骼特效引擎，一键输出 32–55 秒 1080p 配音防闪烁动画短片。"
description_en: "Turn any book title, reading notes, or PDF/TXT into a 32-55s 1080p articulated skeletal animated short film across 4 cinematic visual styles with 0 AI video credits and 0 npm installs."
license: MIT
homepage: https://github.com/magicjacky/book-cinema
visibility: "public"
---

# book-cinema：一本书直出电影感纯代码骨骼动画

本 Skill 将任意一本书（书名、笔记、PDF/EPUB/TXT）转化为 **32–55 秒 1080p 30fps 带配音、配乐、物理转场音效与电影特效的完整 MP4 短片**。全程零 AI 视频积分、零外部静图、零 npm 依赖。

## 核心铁律（严禁违背）

1. **绝不做“高级 PPT”**：禁止只画静态卡片 + 缩放淡入。每一幕必须有**真实多关节骨骼角色、动物或物理对象的连续动作表演**（迈步、挥手、拨算盘、骑马疾驰、跑步跃阶、看表拍桌、刚体坍塌碰撞、物体随台词形态演变），优先复用 `/skill/engine/` 下的骨骼库与 `VfxKit` 特效库，并围绕新书情节做定制道具与动作编排。
2. **绝不复刻文字重叠或字体闪烁**：
   - 必须通过 `engine/render_cinema.mjs` 渲染（内置自动剥离注释 + 唯一上屏字符 WebFont 锁死，消除前期闪烁）。
   - 终章金句大字出现时，底部字幕必须自动隐藏（`if (t >= lastLine.start - 0.12) return;`），严禁大小字同时复读。
   - 顶部信息牌、印章与标题留足安全间距，开渲前必须跑 `--stills` 抽帧自检无遮挡、无 JS 报错。
3. **零外部图片 / 零 AI 视频抽卡 / 严禁 npm 安装**：
   - 画面由 Canvas2D + 骨骼引擎 + `VfxKit` 100% 纯代码生成；音视频由 Python（`edge-tts` + 内置静态 `imageio-ffmpeg`）+ Node 22+ 原生 Chrome/Chromium/Edge CDP 直出。
   - **严禁运行 `npm install`（包括 `npm install ffmpeg-static` / `ffprobe-static`）**，所有缺失依赖一律按下方 Step 0 的零 npm 方式补齐。
4. **严格区分「引擎预设配置」与「本轮工具实测值」**：
   - 成片目标时长统一为 **32–55 秒**。若 `build_audio.py` 实测时长不在该区间内，须补齐/精简台词后重跑，或在交付报告中**如实说明偏短/偏长**，不得把 `< 32s` 的产物描述为“落在标准区间内”。
   - 最终交付或验收报告中，**只允许把本轮工具实际打印/探测到的数值写成实测事实**（如 `render_cinema.mjs` 输出的 `[VERIFY] Video/Audio` 分辨率、帧率、编码、采样率、时长、文件大小）；引擎内预设滤镜参数（如 `loudnorm=I=-16`、人声闪避算法、合成音效事件）未经专门声学测量工具实测时，只能标注为「引擎预设配置」，不可写成“经实测达到 -16 LUFS”。

## 四大风格自动路由（按书题材决定，用户指定时听用户的）

阅读本 Skill 目录下的 `references/style_guide.md` 掌握全部引擎函数签名、**返回值结构（如 `solve2BoneIK` 返回 `{ jx, jy, ex, ey }`）** 与调用示例，再按题材挑选最匹配的风格：

1. **`oriental_scroll`（16:9 · 青绿宋画 × 国风骨骼 × 电影光效）**：历史、人物传记、古风小说、古典文学（`tang_rig.js` + `vfx_kit.js`）。
2. **`dark_cinema`（16:9 · 暗黑科幻骨骼 × 3D 透视数据雕塑）**：个人成长、硬核科普、商业思维、心理与认知（`atomic_rig.js` + `vfx_kit.js`，纯代码 3D 冰块炸裂 / 黄金柱海 / 陀飞轮，免装 Blender）。
3. **`storybook_night`（9:16 · 星海童话绘本 × 治愈骨骼动画）**：文学小说、童话哲思、散文、育儿绘本（`kurz_rig.js` + `vfx_kit.js`）。
4. **`editorial_magazine`（9:16 · Vox 瑞士编辑部 × 2D 刚体物理 × 职场双人喜剧）**：职场沟通、管理方法论、效率拆解、理财常识（`office_rig.js` + `vfx_kit.js`）。

## 标准执行流（Step 0 → Step 5）

记本 Skill 所在目录为 `<SKILL_DIR>`（如 `~/.workbuddy/skills/book-cinema`）。

### Step 0：环境预检与依赖补齐（必做，零 npm）
开始制作前先执行一次环境预检，快速确认 Python、`ffmpeg`、Node 22+ 与无头浏览器 CDP 均已就绪：
```bash
python -X utf8 "<SKILL_DIR>/engine/check_env.py" --probe-browser
```
若某项报 `MISSING` 或 `FAILED`，按对应引导一次性补齐（**切勿用 `npm install`**）：
- **缺少 Python 依赖或缺少 `ffmpeg`（最常见）**：
  - **首选（推荐，PyPI 镜像秒装、无需外网下载 gyan.dev）**：执行 `python -m pip install -r "<SKILL_DIR>/requirements.txt"`。`requirements.txt` 已内置 `imageio-ffmpeg>=0.5.1`，`build_audio.py` 与 `render_cinema.mjs` 会自动解析该静态 `ffmpeg` 二进制，且无需单独安装 `ffprobe`。
  - **系统级备选**：Windows 可用 `winget install Gyan.FFmpeg`；macOS 可用 `brew install ffmpeg`；Ubuntu/Debian 可用 `sudo apt-get install -y ffmpeg`；已有本地二进制时设置环境变量 `FFMPEG_PATH="<ffmpeg绝对路径>"`。
- **缺少浏览器，或系统 Edge/Chrome 启动失败**：
  - `render_cinema.mjs` 已内置多浏览器扫描（Chrome > Playwright Chromium > Edge）、空闲端口轮询（兼容 Windows `msedge.exe` 启动器脱离）及 GPU → SwiftShader 软件渲染 → 旧版 Headless 三档自动回退。
  - 若 `--probe-browser` 仍报全部浏览器缺失或启动失败，**首选零 npm 安装独立 Chromium**：
    ```bash
    python -m pip install playwright && python -m playwright install chromium
    ```
    装完后 `render_cinema.mjs` 会自动发现 Playwright 缓存中的 Chromium 并优先使用；也可安装 Google Chrome 或通过环境变量 `CHROME_PATH="<浏览器绝对路径>"` 指定可执行文件。
- **Node.js 低于 22**：升级到 Node.js 22+（内置原生 `WebSocket`）。

### Step 1：立项与写短句口播脚本 (`<proj>/script.json`)
- 在目标工作区创建项目目录 `<proj>/`（如 `./su-dongpo/`）。
- 将书籍核心冲突、反直觉细节与收尾金句浓缩为 **10–13 句短口播**（目标成片总长 **32–55 秒**，每句 12–24 字，切分 `scene: 0, 1, 2, 3[, 4]` 对应 4–5 幕强起承转合）：
```json
{
  "id": "book-slug",
  "title": "书名",
  "subtitle": "作者 著",
  "style": "oriental_scroll",
  "aspect": "16:9",
  "voice": "zh-CN-YunjianNeural",
  "voice_eq": "warm_male",
  "lead_in": 2.2,
  "tail": 2.4,
  "lines": [
    { "id": "l01", "scene": 0, "text": "第一句高钩子开场，", "rate": "-2%", "pause": 0.25 }
  ]
}
```

### Step 2：生成配音混音母带与精确时间轴
```bash
python -X utf8 "<SKILL_DIR>/engine/build_audio.py" "<proj>/script.json"
```
产物：`<proj>/final_mix.m4a`（48 kHz 立体声 AAC，引擎内置人声 EQ、配乐闪避、物理转场音效与目标响度 `loudnorm=I=-16` 滤镜）与 `<proj>/timeline.json`（含精确 `scene_starts`、每句 `start/end` 与实测时长）。
- **时长检查**：观察终端输出的 `dur=XX.XXs`。若触发 `[DURATION WARN]`（`< 32.0s` 或 `> 55.0s`），请增删 1–2 句台词或微调 `pause` 后重跑本步骤，使实测时长稳定落在 **32–55 秒** 内。

### Step 3：编写定制骨骼动画 `scene.html`
- **必读手册**：完整阅读 `references/style_guide.md`（已与源码 100% 对齐，明确写清 `solve2BoneIK` 返回 `{ jx, jy, ex, ey }` 等全部签名与示例），**不要通读上千行的 `templates/ref_*.html`**（仅查特定道具画法时按需局部参考）。
- 在 `<proj>/scene.html` 中按以下**强制接口契约**编写：
  1. 用 `<script src="/skill/engine/kurz_rig.js"></script>`、`<script src="/skill/engine/vfx_kit.js"></script>` 与对应风格骨骼库引入引擎（`render_cinema.mjs` 自动挂载 `/skill/` 虚拟根，无需拷贝引擎文件）。
  2. 通过 `const tl = await (await fetch('./timeline.json')).json();` 加载时间轴，按 `tl.aspect === '9:16'` 自动设定 `W=1080, H=1920` 或 `W=1920, H=1080`。
  3. 引入 jsDelivr `@fontsource` 字体（`noto-serif-sc` / `noto-sans-sc` / `space-grotesk`，国风可加 `ma-shan-zheng`）。
  4. 挂载画布 `<canvas id="stage"></canvas>`，实现 `window.renderFrame = (t) => { ... }`（同步或 `async` 均可），设置 `window.__COVER_TIME = <高光秒数>`，渲染第 0 帧后置 `window.__BOOK_READY = true`。
  5. **必须结合新书内容定制道具、数据可视化与角色表演**（不可照搬旧书台词或硬编码旧书标题）。

### Step 4：关键帧视觉自检（不可跳过）
抽取覆盖全部幕次的 6–9 个关键时间点：
```bash
node "<SKILL_DIR>/engine/render_cinema.mjs" "<proj>/scene.html" --stills 2.5,8.5,15.0,22.0,30.0,36.0
```
- 渲染器会实时捕获并打印任何页面 JS 异常与行号；若报 `scene.html runtime error`，先修完代码再重跑 `--stills`。
- 逐张检查 `<proj>/review/still-*.jpg`（确认字体清晰、角色肢体比例自然、无文字重叠、动作贴合该秒台词）。有瑕疵直接修 `scene.html` 再抽帧复查。

### Step 5：全片 1080p 渲染与实测验收交付
```bash
node "<SKILL_DIR>/engine/render_cinema.mjs" "<proj>/scene.html" --workers 2
```
渲染完成后，直接读取终端输出的 `DONE:`、`[VERIFY] Video:`、`[VERIFY] Audio:`（若本机有 `ffprobe` 也可补充核对），确认以下**本轮实测指标**后交付 `<proj>/<id>.mp4` 与封面 `<proj>/<id>_cover.jpg`：
- 视频轨实测：`1920x1080`（横屏）或 `1080x1920`（竖屏）、`30 fps`、`h264`、`yuv420p`；
- 音频轨实测：`aac`、`48000 Hz`、`stereo`；
- 实测时长与文件体积：如实填写工具返回的实际秒数与 MB；
- **事实核验底线**：只将工具实际输出的项列为“实测结果”；`loudnorm=I=-16`、自动人声闪避、转场音效等未用声学工具二次实测的参数仅注明为“引擎预设配置”；若任一环节受阻未能产出 MP4，如实报告中断阶段与真实原因，并按题面/用户要求完成回应文档。

## 使用示例（中英文对齐）

### 中文示例
1. 用「一本书变电影感骨骼动画」技能，把《苏东坡传》做成一支 40 秒 16:9 青绿宋画多关节骨骼动画，展示少年高中、乌台诗案雨夜贬谪到赤壁破晓「一蓑烟雨任平生」的全程剧情并直接输出 1080p MP4
2. 用「一本书变电影感骨骼动画」技能，把我文件夹里的《原子习惯》读书笔记做成 45 秒暗黑科幻 3D 透视骨骼动画，用跑步/读书/破冰和 37.78 倍复利阶梯讲透微习惯系统
3. 用「一本书变电影感骨骼动画」技能，把《金字塔原理》做成 35 秒 9:16 竖屏 Vox 瑞士编辑部动画，用废话便利贴刚体坍塌和员工向看表老板汇报反转讲清结论先行

### English Examples
1. Use BookCinema to turn The Gay Genius (Su Dongpo) into a 40s 16:9 Song-Dynasty blue-green articulated animated short film with custom calligraphy scrolls, rainstorm gallop, and golden dawn finale in 1080p MP4
2. Use BookCinema to convert my Atomic Habits reading notes into a 45s dark sci-fi articulated animated film featuring habit chambers, 0°C ice breakthrough, and a 37.78x compound staircase
3. Use BookCinema to transform The Pyramid Principle into a 35s 9:16 Vox Swiss-grid editorial animation with 2D rigid-body sticky-note collapse and a presenter-vs-boss workplace turnaround
