# BookCinema 四风格美术与骨骼引擎 API 手册

所有由本 Skill 生成的 `scene.html` 均直接通过虚拟路径 `/skill/engine/*.js` 加载引擎，无需拷贝文件、零 npm 依赖。

## 1. 核心基座 `KurzRig` (`/skill/engine/kurz_rig.js`)
- 数学与缓动：`clamp(v, a, b)`, `lerp(a, b, t)`, `seg(t, a, b)`, `easeOut(x)`, `easeIO(x)`, `easeBack(x)`, `makeRng(seed)`
- **解析式 2-Bone IK**：`solve2BoneIK(ax, ay, bx, by, L1, L2, bendDir)`
  - Canvas2D 中 Y 轴向下、角色朝右 `+X` 时：**人类膝盖向前弯 `bendDir = -1`，手肘向后弯 `bendDir = +1`**。
- 渐变圆锥肢体：`drawTaperedLimb(ctx, x0, y0, x1, y1, r0, r1, colA, colB)`
- 胶片微颗粒与眨眼：`createGrainCanvas(256, 256)`, `blinkAmount(t, offset)`
- 氛围光影与童话组件：
  - `drawGodRays(ctx, ox, oy, count, len, spreadRad, startAng, colRgba, t)`
  - `drawKurzCloud(ctx, x, y, sc, topCol, botCol, alpha)`
  - `drawKurzPrince(ctx, x, y, sc, t, { dir, action, walkPhase, wind, lookX, lookY, rimCol })`（动作：`walk` / `idle` / `kneel` / `sit` / `carry` / `water` / `placeDome`）
  - `drawKurzFox(ctx, x, y, sc, t, { dir, sitMix, runPhase, lookX })`
  - `drawKurzAdult(ctx, x, y, sc, t, { dir, walkPhase, prop })`
  - `drawKurzRose(ctx, x, y, sc, t, { bloom, wind, domeProg })`
  - `drawOrnateLantern(ctx, x, y, sc, t, alpha)`, `drawWoodenChair(ctx, x, y, sc, dir)`

## 2. 电影特效库 `VfxKit` (`/skill/engine/vfx_kit.js`)
- `drawLensFlare(ctx, sx, sy, cx, cy, '255, 224, 152', intensity)`：宽银幕水平拉丝眩光 + 轴向虚化光斑
- `drawLightningBolt(ctx, x1, y1, x2, y2, seed, alpha)`：分形叉状闪电
- `drawIncenseSmoke(ctx, x, y, t, height, '238, 226, 206', alpha, strands)`：盘旋檀香/余烟/果香雾
- `drawShockwaveBurst(ctx, x, y, p, ringRgb, sparkRgb, count, maxR)`：双环能量/朱砂落印冲击波
- `drawWaterfall(ctx, x, y, w, h, t, alpha)`：宋画银练飞瀑
- `drawRainPuddleRipples(ctx, W, yMin, yMax, t, count, colRgb)`：雨夜水洼涟漪
- `drawWindSlipstream(ctx, x, y, len, amp, t, col, lw)`：疾驰破风气流缎带
- `drawForegroundSpeedPass(ctx, W, H, dt, speed)`：高速景深前景赤旗与松枝掠过
- `drawSparkleStar(ctx, x, y, r, col, rot)`：四芒星高光

## 3. 四大垂直风格专属骨骼库

| 风格 ID | 推荐画幅 | 默认声线 & EQ | 专属引擎 | 适用书籍题材 |
| :--- | :--- | :--- | :--- | :--- |
| `oriental_scroll` | `16:9` (1920×1080) | `zh-CN-YunjianNeural` / `warm_male` | `tang_rig.js` + `vfx_kit.js` | 历史传记、古风小说、古典名著、诗词人物（如《长安的荔枝》《明朝那些事儿》《苏东坡传》） |
| `dark_cinema` | `16:9` (1920×1080) | `zh-CN-YunxiNeural` / `trailer_deep` | `atomic_rig.js` + `vfx_kit.js` | 个人成长、硬核科幻、心理学、底层规律、认知跃迁（如《原子习惯》《三体》《深度工作》） |
| `storybook_night` | `9:16` (1080×1920) | `zh-CN-XiaoxiaoNeural` / `warm_female` | `kurz_rig.js` + `vfx_kit.js` | 治愈文学、童话哲思、成长绘本、散文情感（如《小王子》《活着》《解忧杂货店》） |
| `editorial_magazine` | `9:16` (1080×1920) | `zh-CN-YunyangNeural` / `crisp_host` | `office_rig.js` + `vfx_kit.js` | 职场方法论、商业管理、逻辑思维、效率工具（如《金字塔原理》《高效能人士的七个习惯》） |

### 专属引擎函数速查
- **`TangRig`** (`/skill/engine/tang_rig.js`)：`drawRibbon`, `drawLitchiBranch(ctx,x,y,sc,t,decayP)`, `drawTangOfficial(ctx,x,y,sc,t,{dir,action,wind,rimCol})`（`drunk_scroll`/`abacus`/`pack_jar`/`gaze`）, `drawGallopingHorseAndRider(ctx,x,y,sc,t,{speed,isNight})`, `drawBambooIceJar(ctx,x,y,sc,t,fillProg)`, `drawChanganGate(ctx,x,y,sc,t,isNight)`
- **`AtomicRig`** (`/skill/engine/atomic_rig.js`)：`drawModernHero(ctx,x,y,sc,t,{dir,action,rimCol,accentCol,runSpd})`（`check_days`/`wakeup`/`read`/`run`/`heat_dial`/`slump`/`conduct`）, `drawIceCube3D(ctx,cx,cy,size,t,shatterP)`, `drawCompoundPillars3D(ctx,x0,x1,baseY,maxH,count,prog,t)`, `drawTourbillonRings3D(ctx,cx,cy,rad,t)`
- **`OfficeRig`** (`/skill/engine/office_rig.js`)：`drawOfficeChar(ctx,x,y,sc,t,{role,dir,action})`（`role:'presenter'|'boss'`，`ramble_panic`/`watch_frown`/`halt_question`/`pointer_present`/`sort_pillars`/`confident_pitch`/`approve_nod`）, `drawVoxHighlighter(ctx,x,y,w,h,p,col)`, `drawSwissStamp(ctx,x,y,txt,col,stampP,rot)`
