# BookCinema 四风格美术与骨骼引擎 API 手册（v1.0.1 源码对齐版）

所有由本 Skill 生成的 `scene.html` 均直接通过虚拟路径 `/skill/engine/*.js` 加载引擎，无需拷贝文件、零 npm 依赖。

## 1. 核心基座 `window.KurzRig` (`/skill/engine/kurz_rig.js`)

### 数学、缓动与随机数
- `clamp(v, a = 0, b = 1)` → `number`
- `lerp(a, b, t)` → `number`
- `seg(t, a, b)` → `number`（将时间 `t` 映射到 `[a, b]` 的 `0..1` 进度）
- `easeOut(x)` / `easeIO(x)` / `easeBack(x)` → `number`
- `makeRng(seed)` → `() => number`（确定性 `0..1` 伪随机数生成器）
- `blinkAmount(t, offset = 0)` → `number`（`0..1` 眨眼闭眼量）
- `createGrainCanvas(w = 256, h = 256)` → `HTMLCanvasElement`（离线胶片微颗粒纹理画布）

### 解析式 2-Bone IK 与渐变肢体（重点：核准返回值结构！）
- **`solve2BoneIK(ax, ay, bx, by, L1, L2, bendDir = -1)`**
  - **返回值**：**对象 `{ jx, jy, ex, ey }`**（不可当普通数组用；`jx, jy` 为中间关节坐标，`ex, ey` 为经总臂长 `L1 + L2` 限长后的末端坐标）。
  - **方向约定**：Canvas2D 中 Y 轴向下、角色朝右 `+X` 时，**人类膝盖向前弯 `bendDir = -1`，手肘向后弯 `bendDir = +1`**。
- **`drawTaperedLimb(ctx, x0, y0, x1, y1, r0, r1, colA, colB)`** → `void`
  - 用线性渐变绘制圆头圆锥形肢体（起点 `(x0, y0)` 半径 `r0` 到终点 `(x1, y1)` 半径 `r1`）。所有坐标与半径必须为有限数值（`Number.isFinite`）。

**标准调用示例（直接照抄即可）：**
```js
const R = window.KurzRig;
const leg = R.solve2BoneIK(hipX, hipY, footX, footY, 34, 34, -1); // 返回 { jx, jy, ex, ey }
R.drawTaperedLimb(ctx, hipX, hipY, leg.jx, leg.jy, 9, 7, '#2d3f5e', '#1a2740');
R.drawTaperedLimb(ctx, leg.jx, leg.jy, leg.ex, leg.ey, 7, 5, '#253552', '#141e33');
```

### 氛围光影与童话组件（`storybook_night` 常用）
- `drawGodRays(ctx, ox, oy, count, len, spreadRad, startAng, colRgba, t)` → `void`
- `drawKurzCloud(ctx, x, y, sc, topCol, botCol, alpha = 1.0)` → `void`
- `drawFlowingScarf(ctx, ax, ay, dir, t, wind = 1.0, lenScale = 1.0)` → `void`
- `drawKurzPrince(ctx, x, y, sc, t, pose = {})` → `void`
  - `pose` 可选字段：`dir` (`1 | -1`), `action` (`'idle' | 'walk' | 'carry' | 'kneel' | 'sit' | 'water' | 'placeDome'`), `wind`, `walkPhase`, `lookX`, `lookY`, `rimCol`, `groundShadow`, `kneelAmt`, `pourAmt`, `lowerAmt`, `blinkOffset`
- `drawKurzFox(ctx, x, y, sc, t, pose = {})` → `void`
  - `pose` 可选字段：`dir` (`1 | -1`), `sitMix` (`0` 奔跑 ~ `1` 端坐), `trotPhase`, `speed`
- `drawKurzAdult(ctx, x, y, sc, t, prop = 'house', phase = 0)` → `void`（注意：`prop` 与 `phase` 是位置参数，不是对象！）
- `drawKurzRose(ctx, x, y, sc, t, opts = {})` → `void`
  - `opts` 可选字段：`bloom` (`0..1`), `windBend`, `domeOffsetY`（`null` 表示不画玻璃罩，传数值表示玻璃罩相对垂直偏移）
- `drawOrnateLantern(ctx, x, y, sc, t, lit = 1.0)` → `void`
- `drawWoodenChair(ctx, x, y, sc, rot = 0, dir = 1)` → `void`（注意：第 5 参数为旋转弧度 `rot`，第 6 参数才是朝向 `dir`！）
- `drawBird(ctx, x, y, sc, t, ph = 0, col = '#2c1e38')` → `void`
- `drawButterfly(ctx, x, y, sc, t, ph = 0, col = '#ffe082')` → `void`

## 2. 电影特效库 `window.VfxKit` (`/skill/engine/vfx_kit.js`)
所有函数均返回 `void`：
- `drawLensFlare(ctx, sx, sy, cx, cy, colStr = '255, 224, 152', intensity = 0.75)`：宽银幕水平拉丝眩光 + 轴向光斑
- `drawLightningBolt(ctx, x1, y1, x2, y2, seed, alpha)`：分形叉状闪电
- `drawIncenseSmoke(ctx, x, y, t, height = 190, colRgb = '238, 226, 206', alpha = 0.42, strands = 2)`：盘旋檀香/余烟/雾气
- `drawShockwaveBurst(ctx, x, y, p, ringRgb = '255, 212, 118', sparkRgb = '255, 236, 168', count = 16, maxR = 135)`：双环能量/朱砂落印冲击波（`p` 为 `0..1`）
- `drawWaterfall(ctx, x, y, w, h, t, alpha = 0.75)`：宋画银练飞瀑
- `drawRainPuddleRipples(ctx, W, yMin, yMax, t, count = 18, colRgb = '190, 218, 248')`：雨夜水洼涟漪
- `drawWindSlipstream(ctx, x, y, len, amp, t, col = 'rgba(255, 244, 210, 0.38)', lw = 3.2)`：疾驰破风气流缎带
- `drawForegroundSpeedPass(ctx, W, H, dt, speed = 1550)`：高速景深前景掠过
- `drawSparkleStar(ctx, x, y, r, col = 'rgba(220, 252, 255, 0.92)', rot = 0)`：四芒星高光

## 3. 四大垂直风格路由与专属骨骼库

| 风格 ID | 推荐画幅 | 默认声线 & EQ | 专属引擎 | 适用书籍题材 |
| :--- | :--- | :--- | :--- | :--- |
| `oriental_scroll` | `16:9` (1920×1080) | `zh-CN-YunjianNeural` / `warm_male` | `tang_rig.js` + `vfx_kit.js` | 历史传记、古风小说、古典名著、诗词人物 |
| `dark_cinema` | `16:9` (1920×1080) | `zh-CN-YunxiNeural` / `trailer_deep` | `atomic_rig.js` + `vfx_kit.js` | 个人成长、硬核科普、心理学、底层规律、认知跃迁 |
| `storybook_night` | `9:16` (1080×1920) | `zh-CN-XiaoxiaoNeural` / `warm_female` | `kurz_rig.js` + `vfx_kit.js` | 治愈文学、童话哲思、成长绘本、散文情感 |
| `editorial_magazine` | `9:16` (1080×1920) | `zh-CN-YunyangNeural` / `crisp_host` | `office_rig.js` + `vfx_kit.js` | 职场方法论、商业管理、逻辑思维、效率工具 |

### 专属引擎函数速查（均返回 `void`）
- **`window.TangRig`** (`/skill/engine/tang_rig.js`)：
  - `drawRibbon(ctx, ax, ay, len, segs, baseAng, w0, w1, colA, colB, t, wind = 1.0, ph = 0, sheenCol = null)`
  - `drawLitchiBranch(ctx, x, y, sc, t, decayP = 0)`
  - `drawTangOfficial(ctx, x, y, sc, t, pose = {})`：`pose` 含 `{ dir, action, wind, rimCol }`，`action`: `'idle' | 'drunk_scroll' | 'abacus' | 'pack_jar' | 'gaze'`
  - `drawGallopingHorseAndRider(ctx, x, y, sc, t, opts = {})`：`opts` 含 `{ speed, isNight }`
  - `drawBambooIceJar(ctx, x, y, sc, t, fillProg = 1.0)`
  - `drawChanganGate(ctx, x, y, sc, t, isNight = false)`
- **`window.AtomicRig`** (`/skill/engine/atomic_rig.js`)：
  - `drawModernHero(ctx, x, y, sc, t, pose = {})`：`pose` 含 `{ dir, action, rimCol, accentCol, jacketTop, jacketBot, pantsTop, pantsBot, shoeCol, runSpd }`，`action`: `'idle' | 'check_days' | 'wakeup' | 'read' | 'run' | 'heat_dial' | 'slump' | 'conduct'`
  - `drawIceCube3D(ctx, cx, cy, size, t, shatterP = 0)`
  - `drawCompoundPillars3D(ctx, x0, x1, baseY, maxH, count, prog, t)`
  - `drawTourbillonRings3D(ctx, cx, cy, rad, t)`
- **`window.OfficeRig`** (`/skill/engine/office_rig.js`)：
  - `drawOfficeChar(ctx, x, y, sc, t, opts = {})`：`opts` 含 `{ role: 'presenter' | 'boss', dir, action }`，`action`: `'idle' | 'ramble_panic' | 'watch_frown' | 'halt_question' | 'pointer_present' | 'sort_pillars' | 'confident_pitch' | 'approve_nod'`
  - `drawVoxHighlighter(ctx, x, y, w, h, p, col = 'rgba(255, 210, 51, 0.78)')`
  - `drawSwissStamp(ctx, x, y, txt, col, stampP, rot = -0.14)`

## 4. `scene.html` 最小接口契约（必守）
```js
const tl = await (await fetch('./timeline.json')).json();
const W = tl.aspect === '9:16' ? 1080 : 1920;
const H = tl.aspect === '9:16' ? 1920 : 1080;
const cv = document.getElementById('stage'); cv.width = W; cv.height = H;
const ctx = cv.getContext('2d');
const lastLine = tl.lines[tl.lines.length - 1];
window.__COVER_TIME = Math.min(tl.duration - 2, (tl.scene_starts['2'] ?? 14) + 2.5);
window.renderFrame = (t) => {
  // 1. 绘制当前幕动画（必须有骨骼角色/物理动作）
  // 2. 绘制底部字幕：终章金句大字出现时自动隐藏，防止大小字复读
  if (t < lastLine.start - 0.12) { /* drawSubtitle(t) */ }
};
window.renderFrame(0);
window.__BOOK_READY = true;
```
