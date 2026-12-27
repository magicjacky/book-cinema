---
name: book-cinema
version: "1.0.0"
display_name: "一本书变电影感骨骼动画"
display_name_en: "BookCinema"
description: "一本书转电影感纯代码多关节骨骼动画视频（零 AI 视频积分、零 npm 依赖）。用户输入任意书名、书籍段落、读书笔记或 PDF/TXT/EPUB 文档时触发，自动按题材路由四大差异化风格（青绿宋画国风 / 暗黑科幻 3D / 星海童话绘本 / Vox 瑞士职场物理），完成短句脚本拆解、Edge-TTS 播客级配音配乐、多关节骨骼与电影特效 HTML5 动画编写、关键帧质检与 1080p 防闪烁 MP4 直出。"
description_zh: "给一个书名、读书笔记或 PDF/TXT，零 AI 视频积分、零 npm 依赖，自动匹配 4 大电影级艺术风格与多关节骨骼特效引擎，一键输出 1080p 播客配音防闪烁动画短片。"
description_en: "Turn any book title, reading notes, or PDF/TXT into a 1080p articulated skeletal animated short film across 4 cinematic visual styles with 0 AI video credits and 0 npm installs."
license: MIT
homepage: https://github.com/magicjacky/book-cinema
visibility: "public"
---

# book-cinema：一本书直出电影感纯代码骨骼动画

本 Skill 将任意一本书（书名、笔记、PDF/EPUB/TXT）转化为 **35–55 秒 1080p 30fps 带播客级配音、自动闪避配乐、物理音效与电影特效的完整 MP4 短片**。全程零 AI 视频积分、零外部静图、零 npm 依赖。

## 核心铁律（严禁违背）

1. **绝不做“高级 PPT”**：禁止只画静态卡片 + 缩放淡入。每一幕必须有**真实多关节骨骼角色、动物或物理对象的连续动作表演**（迈步、挥手、拨算盘、骑马疾驰、跑步跃阶、看表拍桌、刚体坍塌碰撞、物体随台词形态演变），优先复用 `/skill/engine/` 下经过验证的骨骼库与 `VfxKit` 特效库，并围绕新书情节做**定制道具与动作编排**。
2. **绝不复刻文字重叠或字体闪烁**：
   - 必须通过 `engine/render_cinema.mjs` 渲染（内置自动剥离注释 + 唯一上屏字符 WebFont 强锁，零前期闪烁）。
   - 终章金句大字出现时，底部字幕必须自动隐藏（`if (t >= L.lastLine.start - 0.12) return;`），严禁大小字同时复读。
   - 顶部信息牌、印章与标题留足安全间距，开渲前必须跑 `--stills` 抽帧自检无遮挡、无报错。
3. **零外部图片 / 零 AI 视频抽卡 / 零 npm 安装**：所有画面由 Canvas2D + 骨骼引擎 + `VfxKit` 100% 纯代码生成；音视频由 Python `edge-tts` + `ffmpeg` + Node 22+ 原生 Chrome CDP 直出。如本机缺 Python 依赖，先执行 `pip install -r <SKILL_DIR>/requirements.txt`。

## 四大风格自动路由（按书题材决定，用户指定时听用户的）

阅读本 Skill 目录下的 `references/style_guide.md` 掌握各引擎 API，并按题材挑选最匹配的风格：

1. **`oriental_scroll`（16:9 · 青绿宋画 × 国风骨骼 × 电影光效）**：历史、人物传记、古风小说、古典文学（`tang_rig.js` + `vfx_kit.js`）。
2. **`dark_cinema`（16:9 · 暗黑科幻骨骼 × 3D 透视数据雕塑）**：个人成长、硬核科普、商业思维、心理与认知（`atomic_rig.js` + `vfx_kit.js`，内置纯代码 3D 冰块炸裂 / 黄金柱海 / 陀飞轮，免装 Blender）。
3. **`storybook_night`（9:16 · 星海童话绘本 × 治愈骨骼动画）**：文学小说、童话哲思、散文、育儿绘本（`kurz_rig.js` + `vfx_kit.js`）。
4. **`editorial_magazine`（9:16 · Vox 瑞士编辑部 × 2D 刚体物理 × 职场双人喜剧）**：职场沟通、管理方法论、效率拆解、理财常识（`office_rig.js` + `vfx_kit.js`）。

## 标准 5 步执行流

记本 Skill 所在目录为 `<SKILL_DIR>`（如 `~/.workbuddy/skills/book-cinema`）。

### Step 1：立项与写短句口播脚本 (`<proj>/script.json`)
- 在当前工作区创建项目目录 `<proj>/`（如 `./su-dongpo/`）。
- 将书籍最震撼的核心冲突、反直觉细节与收尾金句浓缩为 **9–12 句短口播**（总长 32–55 秒，每句 10–24 字，切分 `scene: 0, 1, 2, 3[, 4]` 对应 4–5 幕强起承转合）：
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

### Step 2：生成电影级音频母带与精确时间轴
```bash
python -X utf8 "<SKILL_DIR>/engine/build_audio.py" "<proj>/script.json"
```
产物：`<proj>/final_mix.m4a`（48 kHz 立体声 AAC，含风格配乐、自动人声闪避与物理转场音效）与 `<proj>/timeline.json`（含精确 `scene_starts` 和每句 `start/end`）。

### Step 3：编写定制骨骼动画 `scene.html`
- **高效阅读提示**：直接完整阅读精简手册 `references/style_guide.md`（不到 60 行）即可掌握全部骨骼与特效 API，**不要分片逐行通读上千行的 `templates/ref_*.html`**（仅在需要查特定道具画法时按需局部参考），以节省轮次、一次写出完整定制 `scene.html`。
- 在 `<proj>/scene.html` 中按以下**强制接口契约**编写：
  1. 用 `<script src="/skill/engine/kurz_rig.js"></script>`、`<script src="/skill/engine/vfx_kit.js"></script>` 与对应风格骨骼库引入引擎（`render_cinema.mjs` 自动挂载 `/skill/` 虚拟根，无需拷贝引擎文件）。
  2. 通过 `const tl = await (await fetch('./timeline.json')).json();` 加载精准时间轴，按 `tl.aspect === '9:16'` 自动设定 `W=1080, H=1920` 或 `W=1920, H=1080`。
  3. 引入 jsDelivr `@fontsource` 字体（`noto-serif-sc` / `noto-sans-sc` / `space-grotesk`，国风可加 `ma-shan-zheng`）。
  4. 挂载画布 `<canvas id="stage"></canvas>`，实现 `window.renderFrame = (t) => { ... }`（同步或 `async` 均可），设置 `window.__COVER_TIME = <高光秒数>`，渲染第 0 帧后置 `window.__BOOK_READY = true`。
  5. **必须结合新书内容定制道具、数据可视化与角色表演**（不可照搬旧书台词或硬编码旧书标题）。

### Step 4：关键帧视觉自检（不可跳过）
抽取覆盖全部幕次的 6–9 个关键时间点：
```bash
node "<SKILL_DIR>/engine/render_cinema.mjs" "<proj>/scene.html" --stills 2.5,8.5,15.0,22.0,30.0,38.0
```
检查 `<proj>/review/still-*.jpg`（确认零 JS 报错、字体清晰、角色肢体比例自然、无文字重叠、动作贴合该秒台词）。有瑕疵直接修 `scene.html` 再抽帧复查。

### Step 5：全片 1080p 渲染与验收交付
```bash
node "<SKILL_DIR>/engine/render_cinema.mjs" "<proj>/scene.html" --workers 2
```
用 `ffprobe` 确认 `<proj>/<id>.mp4` 为 1080p 30fps H.264 + 48000 Hz 立体声 AAC，连同封面 `<proj>/<id>_cover.jpg` 一并交付给用户。

## 使用示例（中英文对齐）

### 中文示例
1. 用「一本书变电影感骨骼动画」技能，把《苏东坡传》做成一支 40 秒 16:9 青绿宋画多关节骨骼动画，展示少年高中、乌台诗案雨夜贬谪到赤壁破晓「一蓑烟雨任平生」的全程剧情并直接输出 1080p MP4
2. 用「一本书变电影感骨骼动画」技能，把我文件夹里的《原子习惯》读书笔记做成 45 秒暗黑科幻 3D 透视骨骼动画，用跑步/读书/破冰和 37.78 倍复利阶梯讲透微习惯系统
3. 用「一本书变电影感骨骼动画」技能，把《金字塔原理》做成 35 秒 9:16 竖屏 Vox 瑞士编辑部动画，用废话便利贴刚体坍塌和员工向看表老板汇报反转讲清结论先行

### English Examples
1. Use BookCinema to turn The Gay Genius (Su Dongpo) into a 40s 16:9 Song-Dynasty blue-green articulated animated short film with custom calligraphy scrolls, rainstorm gallop, and golden dawn finale in 1080p MP4
2. Use BookCinema to convert my Atomic Habits reading notes into a 45s dark sci-fi articulated animated film featuring habit chambers, 0°C ice breakthrough, and a 37.78x compound staircase
3. Use BookCinema to transform The Pyramid Principle into a 35s 9:16 Vox Swiss-grid editorial animation with 2D rigid-body sticky-note collapse and a presenter-vs-boss workplace turnaround
