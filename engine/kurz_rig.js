/**
 * KurzRig v2.0 — 电影级精致 Kurzgesagt 纯代码多关节骨骼动画与精细矢量渲染引擎
 * 升级亮点（全面消除“简陋感”）：
 * 1. 小王子角色精修：双层披风翻领、金色肩章流苏、星辰束腰带、短靴铜扣、表情眉毛、虹膜高光眼、三层蓬松发光金发、受环境色驱动的柔和轮廓光
 * 2. 四足小狐狸精修：颊边绒毛簇、内耳绒毛、橘红→深褐渐变绒爪、多层蓬松立体白尖狐尾、灵动胡须与眼部高光
 * 3. 精致场景道具库：维多利亚雕花铁艺路灯与体积光锥、带花瓣明暗切面与露珠的发光红玫瑰、精细麦穗小花簇、翩翩彩蝶、Kurzgesagt 多层立体云团与丁达尔光束
 */
window.KurzRig = (() => {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (t, a, b) => clamp((t - a) / Math.max(0.0001, b - a));
  const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
  const easeIO = (x) => { const t = clamp(x); return t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t+2, 3)/2; };
  const easeBack = (x) => { const t = clamp(x), c1 = 1.7, c3 = c1 + 1; return 1 + c3*Math.pow(t-1, 3) + c1*Math.pow(t-1, 2); };

  function makeRng(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function solve2BoneIK(ax, ay, bx, by, L1, L2, bendDir = -1) {
    if (![ax, ay, bx, by, L1, L2, bendDir].every(Number.isFinite)) {
      const safe = { jx: Number.isFinite(ax) ? ax : 0, jy: Number.isFinite(ay) ? ay : 0, ex: Number.isFinite(bx) ? bx : 0, ey: Number.isFinite(by) ? by : 0 };
      Object.defineProperties(safe, {
        0: { value: safe.jx, enumerable: false },
        1: { value: safe.jy, enumerable: false },
        2: { value: safe.ex, enumerable: false },
        3: { value: safe.ey, enumerable: false },
        length: { value: 4, enumerable: false },
        [Symbol.iterator]: { value: function* () { yield this.jx; yield this.jy; yield this.ex; yield this.ey; }, enumerable: false },
      });
      return safe;
    }
    const dx = bx - ax, dy = by - ay;
    const rawD = Math.hypot(dx, dy);
    const d = clamp(rawD, Math.abs(L1 - L2) + 0.001, L1 + L2 - 0.001);
    const baseAng = Math.atan2(dy, dx);
    const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const angA = Math.acos(cosA);
    const jointAng = baseAng + bendDir * angA;
    const jx = ax + Math.cos(jointAng) * L1;
    const jy = ay + Math.sin(jointAng) * L1;
    const ex = rawD > L1 + L2 ? ax + (dx / rawD) * (L1 + L2) : bx;
    const ey = rawD > L1 + L2 ? ay + (dy / rawD) * (L1 + L2) : by;
    const res = { jx, jy, ex, ey };
    Object.defineProperties(res, {
      0: { value: jx, enumerable: false },
      1: { value: jy, enumerable: false },
      2: { value: ex, enumerable: false },
      3: { value: ey, enumerable: false },
      length: { value: 4, enumerable: false },
      [Symbol.iterator]: { value: function* () { yield this.jx; yield this.jy; yield this.ex; yield this.ey; }, enumerable: false },
    });
    return res;
  }

  function drawTaperedLimb(ctx, x0, y0, x1, y1, r0, r1, colA, colB) {
    if (![x0, y0, x1, y1, r0, r1].every(Number.isFinite)) return;
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const g = ctx.createLinearGradient(x0 + nx * r0, y0 + ny * r0, x0 - nx * r0, y0 - ny * r0);
    g.addColorStop(0, colA);
    g.addColorStop(1, colB);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0 + nx * r0, y0 + ny * r0);
    ctx.lineTo(x1 + nx * r1, y1 + ny * r1);
    ctx.arc(x1, y1, r1, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false);
    ctx.lineTo(x0 - nx * r0, y0 - ny * r0);
    ctx.arc(x0, y0, r0, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false);
    ctx.closePath();
    ctx.fill();
  }

  function createGrainCanvas(w = 256, h = 256) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    const img = g.createImageData(w, h);
    const r = makeRng(9943);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(r() * 255);
      img.data[i] = img.data[i+1] = img.data[i+2] = v;
      img.data[i+3] = 14;
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  function blinkAmount(t, offset = 0) {
    const cycle = (t + offset) % 3.4;
    return cycle > 3.22 ? Math.sin(((cycle - 3.22) / 0.18) * Math.PI) : 0;
  }

  // Kurzgesagt 标志性多层柔和体积云团（底部带暖色霞光受光面，绝不平淡！）
  function drawKurzCloud(ctx, x, y, sc, topCol, botCol, alpha = 1.0) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    const g = ctx.createLinearGradient(0, -56, 0, 34);
    g.addColorStop(0, topCol);
    g.addColorStop(1, botCol);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-115, 22);
    ctx.arc(-78, 4, 34, Math.PI * 0.65, Math.PI * 1.65);
    ctx.arc(-28, -18, 46, Math.PI * 1.05, Math.PI * 1.92);
    ctx.arc(36, -12, 38, Math.PI * 1.1, Math.PI * 1.98);
    ctx.arc(82, 6, 28, Math.PI * 1.2, Math.PI * 0.35);
    ctx.quadraticCurveTo(0, 32, -115, 22);
    ctx.closePath();
    ctx.fill();
    // 顶缘极柔和月光/霞光高光弧
    ctx.fillStyle = 'rgba(255, 250, 238, 0.22)';
    ctx.beginPath();
    ctx.arc(-28, -22, 36, Math.PI * 1.15, Math.PI * 1.82);
    ctx.fill();
    ctx.restore();
  }

  // 丁达尔体积光束（God Rays — 画面高级感的点睛之笔！）
  function drawGodRays(ctx, ox, oy, count, len, spreadRad, startAng, colRgba, t) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < count; i++) {
      const u = i / Math.max(1, count - 1);
      const ang = startAng + (u - 0.5) * spreadRad + Math.sin(t * 0.6 + i * 1.7) * 0.025;
      const w0 = 26 + (i % 3) * 14;
      const w1 = 135 + (i % 3) * 45;
      const ex = ox + Math.cos(ang) * len;
      const ey = oy + Math.sin(ang) * len;
      const nx = -Math.sin(ang), ny = Math.cos(ang);
      const g = ctx.createLinearGradient(ox, oy, ex, ey);
      g.addColorStop(0, colRgba);
      g.addColorStop(0.55, colRgba.replace(/[\d.]+\)$/, (m) => `${(parseFloat(m) * 0.35).toFixed(3)})`));
      g.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(ox + nx * w0, oy + ny * w0);
      ctx.lineTo(ex + nx * w1, ey + ny * w1);
      ctx.lineTo(ex - nx * w1, ey - ny * w1);
      ctx.lineTo(ox - nx * w0, oy - ny * w0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 7 节次级物理波浪金围巾（带斜纹针织纹理 + 双面光影层次 + 飘逸流苏！）
  function drawFlowingScarf(ctx, ax, ay, dir, t, wind = 1.0, lenScale = 1.0) {
    const segs = 7;
    const segLen = 17.5 * lenScale;
    const pts = [{ x: ax, y: ay }];
    let cx = ax, cy = ay;
    for (let i = 1; i <= segs; i++) {
      const u = i / segs;
      const ang = (dir > 0 ? Math.PI : 0)
        + Math.sin(t * 7.2 - i * 0.72) * 0.36 * wind * (0.45 + u)
        + (dir > 0 ? -0.18 : 0.18) * (1 - u * 0.5);
      cx += Math.cos(ang) * segLen;
      cy += Math.sin(ang) * segLen + 2.4 * u;
      pts.push({ x: cx, y: cy });
    }
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // 暗金背影厚度
    ctx.strokeStyle = '#c4720e';
    ctx.lineWidth = 18 * lenScale;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y + 3.5) : ctx.lineTo(p.x, p.y + 3.5)));
    ctx.stroke();
    // 主体鎏金渐变
    const g = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[segs].x, pts[segs].y);
    g.addColorStop(0, '#fff08a'); g.addColorStop(0.45, '#ffcb38'); g.addColorStop(1, '#f7981c');
    ctx.strokeStyle = g;
    ctx.lineWidth = 15 * lenScale;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    // 顶部柔和亮金高光线 + 针织暗纹段
    ctx.strokeStyle = 'rgba(255, 252, 224, 0.55)';
    ctx.lineWidth = 3.2 * lenScale;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y - 4) : ctx.lineTo(p.x, p.y - 4)));
    ctx.stroke();
    // 围巾流苏末梢
    const tail = pts[segs], prev = pts[segs - 1];
    const ta = Math.atan2(tail.y - prev.y, tail.x - prev.x);
    ctx.strokeStyle = '#ffe994'; ctx.lineWidth = 2.8 * lenScale;
    [-0.42, -0.14, 0.14, 0.42].forEach((da) => {
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(tail.x + Math.cos(ta + da) * 16 * lenScale, tail.y + Math.sin(ta + da) * 16 * lenScale);
      ctx.stroke();
    });
    ctx.restore();
  }

  /**
   * 精修版 Kurzgesagt 小王子多关节骨骼角色（含肩章、束腰、袖口翻边、靴扣、眉毛、虹膜高光、三层卷发！）
   */
  function drawKurzPrince(ctx, x, y, sc, t, pose = {}) {
    const dir = pose.dir ?? 1;
    const action = pose.action || 'idle';
    const wind = pose.wind ?? 1.0;
    const walkPhase = pose.walkPhase ?? t * 6.8;
    const lookX = pose.lookX ?? dir * 1.0;
    const lookY = pose.lookY ?? 0.0;
    const rimCol = pose.rimCol || 'rgba(255, 232, 165, 0.72)';

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc * dir, sc);

    if (pose.groundShadow !== false) {
      const sg = ctx.createRadialGradient(0, 2, 4, 0, 2, 38);
      sg.addColorStop(0, 'rgba(6, 10, 24, 0.42)'); sg.addColorStop(1, 'rgba(6, 10, 24, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.ellipse(0, 2, 38, 10, 0, 0, Math.PI * 2); ctx.fill();
    }

    const thighL = 36, shinL = 36, uArmL = 29, fArmL = 27;
    let hipX = 0, hipY = -72, lean = 0, headTilt = 0;
    let lFoot = { x: -12, y: 0 }, rFoot = { x: 12, y: 0 };
    let lHand = { x: -16, y: -64 }, rHand = { x: 18, y: -64 };
    const kneeBend = -1;

    if (action === 'walk' || action === 'carry') {
      const cyc = walkPhase;
      const stride = action === 'carry' ? 24 : 30;
      const lift = action === 'carry' ? 13 : 16;
      const bob = Math.abs(Math.sin(cyc)) * 6;
      hipY = -70 - bob;
      lean = action === 'carry' ? 0.14 : 0.11;
      lFoot = { x: Math.sin(cyc) * stride, y: -Math.max(0, Math.cos(cyc)) * lift };
      rFoot = { x: Math.sin(cyc + Math.PI) * stride, y: -Math.max(0, Math.cos(cyc + Math.PI)) * lift };
      if (action === 'carry') {
        lHand = { x: 32, y: -88 - bob }; rHand = { x: 46, y: -82 - bob };
      } else {
        lHand = { x: Math.sin(cyc + Math.PI) * 26, y: -66 - bob + Math.abs(Math.sin(cyc)) * 6 };
        rHand = { x: Math.sin(cyc) * 26, y: -66 - bob + Math.abs(Math.sin(cyc)) * 6 };
      }
    } else if (action === 'kneel') {
      const kp = clamp(pose.kneelAmt ?? 1.0);
      hipY = lerp(-72, -46, kp); hipX = lerp(0, -8, kp);
      lean = lerp(0, 0.24, kp); headTilt = lerp(0, 0.14, kp);
      lFoot = { x: lerp(-12, -26, kp), y: 0 }; rFoot = { x: lerp(12, 22, kp), y: 0 };
      lHand = { x: lerp(-16, 10, kp), y: lerp(-64, -38, kp) };
      rHand = { x: lerp(18, 48, kp), y: lerp(-64, -46, kp) };
    } else if (action === 'sit') {
      hipY = -44; hipX = -4; lean = 0.06; headTilt = -0.05 + Math.sin(t * 1.4) * 0.04;
      lFoot = { x: 24, y: -2 }; rFoot = { x: 34, y: -2 };
      lHand = { x: 20, y: -54 }; rHand = { x: 18, y: -95 + Math.sin(t * 1.8) * 2 };
    } else if (action === 'water') {
      const pour = clamp(pose.pourAmt ?? 1.0), breath = Math.sin(t * 2.5) * 1.8;
      hipY = -72 + breath; lean = lerp(0.06, 0.16, pour); headTilt = lerp(0.05, 0.16, pour);
      lFoot = { x: -12, y: 0 }; rFoot = { x: 15, y: 0 };
      lHand = { x: -10, y: -68 + breath }; rHand = { x: lerp(28, 46, pour), y: lerp(-82, -96, pour) + breath };
    } else if (action === 'placeDome') {
      const lower = clamp(pose.lowerAmt ?? 0.5);
      hipY = lerp(-74, -66, lower); lean = lerp(0.04, 0.18, lower); headTilt = lerp(-0.12, 0.16, lower);
      lFoot = { x: -13, y: 0 }; rFoot = { x: 15, y: 0 };
      const hy = lerp(-132, -78, lower); lHand = { x: 30, y: hy }; rHand = { x: 48, y: hy };
    } else {
      const breath = Math.sin(t * 2.4) * 2.0;
      hipY = -72 + breath; headTilt = Math.sin(t * 1.3) * 0.05;
      lFoot = { x: -11, y: 0 }; rFoot = { x: 12, y: 0 };
      lHand = { x: -18, y: -64 + breath }; rHand = { x: 18, y: -64 + breath };
    }

    const torsoH = 44;
    const shX = hipX + Math.sin(lean) * torsoH;
    const shY = hipY - Math.cos(lean) * torsoH;
    const headX = shX + Math.sin(lean + headTilt * 0.5) * 24;
    const headY = shY - Math.cos(lean + headTilt * 0.5) * 24;

    const legBack = solve2BoneIK(hipX - 4, hipY, lFoot.x, lFoot.y - 6, thighL, shinL, kneeBend);
    const legFront = solve2BoneIK(hipX + 4, hipY, rFoot.x, rFoot.y - 6, thighL, shinL, kneeBend);
    const armBack = solve2BoneIK(shX - 5, shY + 6, lHand.x, lHand.y, uArmL, fArmL, 1);
    const armFront = solve2BoneIK(shX + 5, shY + 6, rHand.x, rHand.y, uArmL, fArmL, 1);

    // 层次 1：飘动 7 节金围巾 + 后臂 + 后腿短靴
    drawFlowingScarf(ctx, shX - 2, shY + 2, 1, t, wind, 1.0);

    drawTaperedLimb(ctx, shX - 5, shY + 6, armBack.jx, armBack.jy, 7.5, 6.2, '#1f5946', '#133a2d');
    drawTaperedLimb(ctx, armBack.jx, armBack.jy, armBack.ex, armBack.ey, 6.0, 5.2, '#1f5946', '#133a2d');
    ctx.fillStyle = '#c43430'; ctx.beginPath(); ctx.arc(armBack.ex - 1, armBack.ey - 1, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f0c59e'; ctx.beginPath(); ctx.arc(armBack.ex + 1, armBack.ey, 5.5, 0, Math.PI * 2); ctx.fill();

    // 精致小靴子绘制工具（带靴口翻边 + 铜扣高光！）
    function drawBoot(bx, by, far = false) {
      ctx.fillStyle = far ? '#4a2e1d' : '#6e4328';
      ctx.beginPath(); ctx.roundRect(bx - 7, by - 10, 14, 13, 4); ctx.fill();
      ctx.beginPath(); ctx.ellipse(bx + 4, by + 3, 12, 6.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = far ? '#331e12' : '#4a2c1a';
      ctx.fillRect(bx - 8, by + 5, 22, 3.2); // 鞋底
      ctx.fillStyle = '#f2c763'; ctx.fillRect(bx + 1, by - 7, 5, 3.2); // 金铜靴扣
    }
    drawTaperedLimb(ctx, hipX - 4, hipY, legBack.jx, legBack.jy, 9.0, 7.2, '#dfd4be', '#b8ab90');
    drawTaperedLimb(ctx, legBack.jx, legBack.jy, legBack.ex, legBack.ey, 7.0, 5.8, '#dfd4be', '#b8ab90');
    drawBoot(legBack.ex, legBack.ey, true);

    drawTaperedLimb(ctx, hipX + 4, hipY, legFront.jx, legFront.jy, 9.2, 7.4, '#f7efe0', '#d2c4a8');
    drawTaperedLimb(ctx, legFront.jx, legFront.jy, legFront.ex, legFront.ey, 7.2, 6.0, '#f7efe0', '#d2c4a8');
    drawBoot(legFront.ex, legFront.ey, false);

    // 层次 2：精修翡翠绿王子礼服大衣（暗红内衬露边 + 金色束腰带 + 精致双翻领 + 金色肩章！）
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(lean);
    const hemSwing = Math.sin(t * 4.5) * 4.5 * wind;
    // 大衣背面暗红里衬微露
    ctx.fillStyle = '#9e2624';
    ctx.beginPath();
    ctx.moveTo(-16, -42); ctx.lineTo(18, -42);
    ctx.quadraticCurveTo(25, -8, 26 + hemSwing * 0.4, 17);
    ctx.quadraticCurveTo(0, 23, -25 + hemSwing, 15);
    ctx.closePath(); ctx.fill();

    // 翡翠绿主体渐变大衣
    const coatG = ctx.createLinearGradient(-22, -46, 24, 16);
    coatG.addColorStop(0, '#44b38b'); coatG.addColorStop(0.5, '#25755a'); coatG.addColorStop(1, '#144434');
    ctx.fillStyle = coatG;
    ctx.beginPath();
    ctx.moveTo(-15, -46); ctx.lineTo(15, -46);
    ctx.quadraticCurveTo(22, -12, 24 + hemSwing * 0.4, 14);
    ctx.quadraticCurveTo(0, 20, -24 + hemSwing, 12);
    ctx.quadraticCurveTo(-20, -14, -15, -46);
    ctx.closePath(); ctx.fill();

    // 礼服前襟压线 + 红色星辰束腰带 + 鎏金皮带扣
    ctx.strokeStyle = 'rgba(14, 48, 36, 0.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(4, -36); ctx.lineTo(6, 15); ctx.stroke();
    ctx.fillStyle = '#d63e38';
    ctx.beginPath(); ctx.roundRect(-18, -14, 38, 7.5, 3); ctx.fill();
    ctx.fillStyle = '#ffe073';
    ctx.beginPath(); ctx.roundRect(1, -15.5, 10, 10.5, 2.5); ctx.fill();

    // 绯红双翻领 + 金色双排扣 + 皇家金色肩章流苏！
    ctx.fillStyle = '#db433d';
    ctx.beginPath(); ctx.moveTo(-13, -46); ctx.lineTo(13, -46); ctx.lineTo(9, -31); ctx.lineTo(2, -37); ctx.lineTo(-9, -31); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe073';
    [-28, -20, -1].forEach((by) => { ctx.beginPath(); ctx.arc(8, by, 2.6, 0, Math.PI * 2); ctx.fill(); });
    // 金色肩章
    ctx.fillStyle = '#ffd559';
    ctx.beginPath(); ctx.roundRect(-16, -47, 13, 6, 3); ctx.fill();
    ctx.beginPath(); ctx.roundRect(4, -47, 13, 6, 3); ctx.fill();
    // 温暖金色背光轮廓线
    ctx.strokeStyle = rimCol; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(15, -44); ctx.quadraticCurveTo(22, -12, 23 + hemSwing * 0.4, 12); ctx.stroke();
    ctx.restore();

    // 颈部柔软双层针织围巾环
    const ng = ctx.createLinearGradient(shX - 16, shY - 6, shX + 16, shY + 8);
    ng.addColorStop(0, '#ffe878'); ng.addColorStop(1, '#f29f1a');
    ctx.fillStyle = ng;
    ctx.beginPath(); ctx.ellipse(shX + 1, shY + 1, 17, 8, lean, 0, Math.PI * 2); ctx.fill();

    // 层次 3：精致插画感头部（柔和耳廓、表情眉毛、双层虹膜眼神、三层蓬松发光金发！）
    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate(lean * 0.5 + headTilt);
    // 柔和透光小耳朵
    ctx.fillStyle = '#ebb88f'; ctx.beginPath(); ctx.arc(-18, 2, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e09a78'; ctx.beginPath(); ctx.arc(-18, 2, 3.2, 0, Math.PI * 2); ctx.fill();

    // 立体渐变面庞 + 边缘受光高光
    const faceG = ctx.createRadialGradient(8, -6, 4, 0, 0, 25);
    faceG.addColorStop(0, '#fff2e2'); faceG.addColorStop(0.72, '#f7cba2'); faceG.addColorStop(1, '#db9c70');
    ctx.fillStyle = faceG;
    ctx.beginPath(); ctx.arc(0, 0, 23.5, 0, Math.PI * 2); ctx.fill();
    // 面庞边缘受光月牙
    ctx.strokeStyle = rimCol; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, 22.8, -0.55, 0.72); ctx.stroke();

    // 柔和蜜桃腮红与微翘小鼻影
    ctx.fillStyle = 'rgba(242, 114, 102, 0.34)';
    ctx.beginPath(); ctx.ellipse(13, 6.5, 6.2, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(180, 108, 76, 0.35)';
    ctx.beginPath(); ctx.arc(13, 2, 1.8, 0, Math.PI * 2); ctx.fill();

    // 灵动表情眉毛 + 真实眨眼 + 深蓝/深棕虹膜光泽眼睛！
    const bl = blinkAmount(t, pose.blinkOffset || 0);
    const eyeY = -1.5;
    const lookDx = clamp(lookX * dir * 2.2, -2.0, 2.8);
    const lookDy = clamp(lookY * 2.0, -2.0, 2.0);
    // 柔和浅金眉毛
    ctx.strokeStyle = '#c48120'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(4.5, eyeY - 6.5, 4.5, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke();
    ctx.beginPath(); ctx.arc(14.5, eyeY - 6.5, 4.0, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke();

    [4.5, 14.5].forEach((ex, ei) => {
      const er = ei === 0 ? 4.0 : 3.5;
      if (bl > 0.72) {
        ctx.strokeStyle = '#261b18'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(ex, eyeY + 1, er, 0.15, Math.PI - 0.15); ctx.stroke();
      } else {
        // 眼白微光 + 深褐瞳仁 + 暖褐虹膜 + 双高光点（瞬间活起来！）
        ctx.fillStyle = '#fffdf8';
        ctx.beginPath(); ctx.ellipse(ex, eyeY, er + 0.8, (er + 0.6) * (1 - bl * 0.85), 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#241a18';
        ctx.beginPath(); ctx.ellipse(ex + lookDx * 0.45, eyeY + lookDy * 0.35, er * 0.88, er * 0.92 * (1 - bl * 0.85), 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(ex + lookDx * 0.45 + 1.2, eyeY + lookDy * 0.35 - 1.3, 1.45, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(ex + lookDx * 0.45 - 1.0, eyeY + lookDy * 0.35 + 1.1, 0.75, 0, Math.PI * 2); ctx.fill();
      }
    });
    // 温暖浅笑
    ctx.strokeStyle = '#99533e'; ctx.lineWidth = 2.1; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(9.5, 7.5, 4.8, 0.22, Math.PI * 0.78); ctx.stroke();

    // 额前发影（让蓬松金发与额头有真实层次！）
    ctx.fillStyle = 'rgba(168, 102, 48, 0.22)';
    ctx.beginPath(); ctx.arc(-2, -10, 22, Math.PI * 0.85, Math.PI * 2.02); ctx.fill();

    // 三层层次感金色童话卷发 + 顶光亮金挑染
    const hairW = Math.sin(t * 5.2) * 1.9 * wind;
    const hairG = ctx.createLinearGradient(-24, -40, 22, 8);
    hairG.addColorStop(0, '#fff7a8'); hairG.addColorStop(0.45, '#ffce38'); hairG.addColorStop(1, '#d9840e');
    ctx.fillStyle = hairG;
    ctx.beginPath();
    ctx.arc(-4, -10, 24.5, Math.PI * 0.65, Math.PI * 2.02);
    ctx.quadraticCurveTo(21, -20, 12, -13);
    ctx.quadraticCurveTo(2, -15, -7, -10);
    ctx.quadraticCurveTo(-19, -5, -22, 7);
    ctx.closePath(); ctx.fill();
    [[-10, -26, 11.5], [2, -29, 12.5], [13, -23, 9.8], [-20, -16, 9.2]].forEach(([hx, hy, hr], idx) => {
      ctx.beginPath(); ctx.arc(hx + hairW * (idx * 0.25), hy, hr, 0, Math.PI * 2); ctx.fill();
    });
    const spikes = [
      [-6, -32, 3 + hairW, -44, 9, -28],
      [6, -30, 19 + hairW * 1.1, -38, 18, -22],
      [-18, -22, -31 - hairW * 0.6, -28, -21, -12],
    ];
    spikes.forEach(([x0, y0, cx1, cy1, x2, y2]) => {
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx1, cy1, x2, y2); ctx.closePath(); ctx.fill();
    });
    // 顶部丝滑金光发丝弧
    ctx.strokeStyle = 'rgba(255, 253, 224, 0.65)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -22, 13, Math.PI * 1.15, Math.PI * 1.78); ctx.stroke();
    ctx.restore();

    // 层次 4：手部精致黄铜喷壶 + 前臂红袖口
    if (action === 'water') {
      const pour = clamp(pose.pourAmt ?? 1.0);
      ctx.save();
      ctx.translate(armFront.ex + 10, armFront.ey + 2);
      ctx.rotate(lerp(-0.15, 0.58, pour));
      const canG = ctx.createLinearGradient(-14, -14, 14, 14);
      canG.addColorStop(0, '#fff0a6'); canG.addColorStop(0.5, '#e8a82e'); canG.addColorStop(1, '#9e6210');
      ctx.fillStyle = canG;
      ctx.beginPath(); ctx.roundRect(-15, -13, 28, 26, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-10, -9, 6, 18); // 金属反光高光条
      ctx.strokeStyle = '#e5a428'; ctx.lineWidth = 5.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(11, 4); ctx.lineTo(31, -11); ctx.stroke();
      ctx.fillStyle = '#ffe99e'; ctx.beginPath(); ctx.ellipse(33, -12, 5.5, 8.5, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#b57414'; ctx.lineWidth = 3.8;
      ctx.beginPath(); ctx.arc(-13, 0, 10.5, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
      ctx.restore();
    }

    drawTaperedLimb(ctx, shX + 5, shY + 6, armFront.jx, armFront.jy, 7.8, 6.5, '#3fa882', '#1d5e48');
    drawTaperedLimb(ctx, armFront.jx, armFront.jy, armFront.ex, armFront.ey, 6.2, 5.4, '#3fa882', '#1d5e48');
    ctx.fillStyle = '#db433d'; ctx.beginPath(); ctx.arc(armFront.ex - 2, armFront.ey - 1, 6.0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe2be'; ctx.beginPath(); ctx.arc(armFront.ex + 2, armFront.ey + 1, 6.0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /**
   * 精修版四足骨骼 Kurzgesagt 小狐狸（多层蓬松狐尾轮廓、颊毛簇、胡须、深褐毛爪、灵动闪光大眼！）
   */
  function drawKurzFox(ctx, x, y, sc, t, pose = {}) {
    const dir = pose.dir ?? 1;
    const sitMix = clamp(pose.sitMix ?? 0);
    const trotPhase = pose.trotPhase ?? t * 9.5;
    const speed = pose.speed ?? (1 - sitMix);

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc * dir, sc);

    const sg = ctx.createRadialGradient(-4, 2, 5, -4, 2, lerp(48, 38, sitMix));
    sg.addColorStop(0, 'rgba(72, 36, 6, 0.36)'); sg.addColorStop(1, 'rgba(72, 36, 6, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.ellipse(-4, 2, lerp(48, 38, sitMix), 10, 0, 0, Math.PI * 2); ctx.fill();

    const bob = Math.sin(trotPhase * 2) * 4.5 * speed;
    const chestX = lerp(18, 8, sitMix), chestY = lerp(-44 + bob, -56, sitMix);
    const hipX = lerp(-24, -14, sitMix), hipY = lerp(-40 - bob * 0.6, -24, sitMix);

    // 1. 蓬松多层次白尖大狐尾（粗细渐变的饱满水滴形曲线，绝不是一根均匀管道！）
    ctx.save();
    const tailWag = Math.sin(t * 5.8) * 0.35;
    const tPts = [{ x: hipX - 4, y: hipY + 2 }];
    let tx = hipX - 4, ty = hipY + 2;
    for (let i = 1; i <= 4; i++) {
      const a = lerp(Math.PI * 0.85, Math.PI * 1.18, sitMix) + tailWag * (0.4 + i * 0.22) + Math.sin(t * 5.8 - i * 0.65) * 0.18;
      tx += Math.cos(a) * 16; ty += Math.sin(a) * 16;
      tPts.push({ x: tx, y: ty });
    }
    const radii = [10, 16, 17, 13, 5];
    for (let i = 0; i < 4; i++) {
      const isTip = i >= 2;
      drawTaperedLimb(ctx, tPts[i].x, tPts[i].y, tPts[i+1].x, tPts[i+1].y, radii[i], radii[i+1],
        isTip ? '#fff7e6' : '#f7883b', isTip ? '#edd9b8' : '#c94c18');
    }
    ctx.restore();

    // 2. 四条腿精确 2-Bone IK 真实对角步态
    const legH = 22;
    function drawFoxLeg(sx, sy, ph, isFront, isFar) {
      const stride = 20 * speed, lift = 12 * speed;
      const fx = lerp(sx + Math.sin(ph) * stride, sx + (isFront ? 10 : 12), sitMix);
      const fy = lerp(-Math.max(0, Math.cos(ph)) * lift, -2, sitMix);
      const ik = solve2BoneIK(sx, sy, fx, fy - 4, legH, legH, isFront ? -1 : 1);
      drawTaperedLimb(ctx, sx, sy, ik.jx, ik.jy, 7.6, 5.5, isFar ? '#bf4618' : '#f2742e', isFar ? '#8a2e0d' : '#c74816');
      drawTaperedLimb(ctx, ik.jx, ik.jy, ik.ex, ik.ey, 5.2, 4.2, isFar ? '#362119' : '#4a2e23', '#1f120e');
      ctx.fillStyle = '#241510'; ctx.beginPath(); ctx.ellipse(ik.ex + 3, ik.ey + 3, 6.8, 4.4, 0, 0, Math.PI * 2); ctx.fill();
    }
    drawFoxLeg(hipX + 2, hipY + 4, trotPhase + Math.PI, false, true);
    drawFoxLeg(chestX - 2, chestY + 6, trotPhase, true, true);

    // 3. 橘红渐变躯干 + 蓬松奶白毛绒胸围 + 暖金背脊受光
    drawTaperedLimb(ctx, hipX, hipY, chestX, chestY, 20, 21.5, '#fa8c3e', '#cc4a18');
    ctx.fillStyle = '#fff5e4';
    ctx.beginPath(); ctx.ellipse(chestX + 10, chestY + 6, 13.5, 19, 0.25, 0, Math.PI * 2); ctx.fill();
    // 胸前绒毛小尖簇
    ctx.beginPath(); ctx.moveTo(chestX + 14, chestY + 20); ctx.lineTo(chestX + 22, chestY + 12); ctx.lineTo(chestX + 18, chestY + 2); ctx.fill();

    drawFoxLeg(hipX - 2, hipY + 4, trotPhase, false, false);
    drawFoxLeg(chestX + 2, chestY + 6, trotPhase + Math.PI, true, false);

    // 4. 灵动小狐狸头部（双耳内绒毛 + 蓬松颊毛 + 精致胡须 + 闪光大眼！）
    const headX = chestX + lerp(16, 8, sitMix);
    const headY = chestY - lerp(18, 26, sitMix);
    const headTilt = Math.sin(t * 2.1) * 0.08 * sitMix - 0.05 * speed;
    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate(headTilt);

    const earTwitch = Math.pow(Math.max(0, Math.sin(t * 2.3)), 8) * Math.sin(t * 26) * 0.22;
    [[-10, -14, -0.35, '#cc4b18'], [4, -16, 0.22 + earTwitch, '#f57d33']].forEach(([ex, ey, er, ec]) => {
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(er);
      ctx.fillStyle = ec;
      ctx.beginPath(); ctx.moveTo(-11, 5); ctx.quadraticCurveTo(0, -36, 2, -34); ctx.quadraticCurveTo(11, -10, 11, 5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe9cc';
      ctx.beginPath(); ctx.moveTo(-5.5, 3); ctx.quadraticCurveTo(0, -25, 1, -23); ctx.quadraticCurveTo(5.5, -8, 5.5, 3); ctx.closePath(); ctx.fill();
      ctx.restore();
    });

    const fg = ctx.createRadialGradient(4, -5, 4, 0, 0, 26);
    fg.addColorStop(0, '#ffa352'); fg.addColorStop(0.72, '#eb6624'); fg.addColorStop(1, '#ba3e12');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.ellipse(0, 0, 21.5, 18.5, 0, 0, Math.PI * 2); ctx.fill();
    // 颊边奶白蓬松绒毛簇
    ctx.fillStyle = '#fff5e4';
    ctx.beginPath();
    ctx.moveTo(-10, 6); ctx.quadraticCurveTo(-18, 12, -8, 14); ctx.quadraticCurveTo(-2, 18, 8, 15);
    ctx.quadraticCurveTo(24, 15, 29, 7); ctx.quadraticCurveTo(25, 0, 6, -1); ctx.closePath(); ctx.fill();
    // 黑亮小鼻头 + 轻柔胡须
    ctx.fillStyle = '#241815';
    ctx.beginPath(); ctx.ellipse(28.5, 6.2, 4.4, 3.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(29.5, 5.0, 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(130, 65, 32, 0.42)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(18, 8); ctx.lineTo(34, 11); ctx.moveTo(17, 11); ctx.lineTo(32, 16); ctx.stroke();

    // 灵动琥珀闪光大眼睛
    const fbl = blinkAmount(t, 1.3);
    if (fbl > 0.7) {
      ctx.strokeStyle = '#241815'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(9, -2, 4.4, 0.1, Math.PI - 0.1); ctx.stroke();
    } else {
      ctx.fillStyle = '#1f1512';
      ctx.beginPath(); ctx.ellipse(9, -2, 4.3, 4.8 * (1 - fbl * 0.85), 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d47c2a';
      ctx.beginPath(); ctx.arc(8.5, -0.5, 2.2 * (1 - fbl * 0.8), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(10.5, -3.8, 1.65, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(7.5, 0.2, 0.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  // 精修版 Kurzgesagt 西装机械大人（含白衬衫领口、礼帽缎带、反光眼镜、金属公文箱/房屋/星罐）
  function drawKurzAdult(ctx, x, y, sc, t, prop = 'house', phase = 0) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    const cyc = t * 5.8 + phase, bob = Math.abs(Math.sin(cyc)) * 4, stride = 20, hipY = -66 - bob;
    const lF = { x: Math.sin(cyc) * stride, y: -Math.max(0, Math.cos(cyc)) * 10 };
    const rF = { x: Math.sin(cyc + Math.PI) * stride, y: -Math.max(0, Math.cos(cyc + Math.PI)) * 10 };
    const leg1 = solve2BoneIK(-5, hipY, lF.x, lF.y - 4, 34, 34, -1);
    const leg2 = solve2BoneIK(5, hipY, rF.x, rF.y - 4, 34, 34, -1);

    ctx.fillStyle = 'rgba(5, 8, 20, 0.45)'; ctx.beginPath(); ctx.ellipse(0, 2, 30, 7, 0, 0, Math.PI * 2); ctx.fill();
    drawTaperedLimb(ctx, -5, hipY, leg1.jx, leg1.jy, 8, 6.5, '#1d2842', '#101729');
    drawTaperedLimb(ctx, leg1.jx, leg1.jy, leg1.ex, leg1.ey, 6.5, 5.2, '#1d2842', '#101729');
    drawTaperedLimb(ctx, 5, hipY, leg2.jx, leg2.jy, 8, 6.5, '#2b3a5e', '#162038');
    drawTaperedLimb(ctx, leg2.jx, leg2.jy, leg2.ex, leg2.ey, 6.5, 5.2, '#2b3a5e', '#162038');

    const bg = ctx.createLinearGradient(-22, hipY - 58, 22, hipY);
    bg.addColorStop(0, '#3c5180'); bg.addColorStop(1, '#1a2440');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(-22, hipY - 56, 44, 62, 14); ctx.fill();
    // 白衬衫 V 领 + 绯红领带
    ctx.fillStyle = '#eef4ff';
    ctx.beginPath(); ctx.moveTo(-2, hipY - 56); ctx.lineTo(15, hipY - 56); ctx.lineTo(7, hipY - 36); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#eb4b4b';
    ctx.beginPath(); ctx.moveTo(4, hipY - 54); ctx.lineTo(10, hipY - 54); ctx.lineTo(12, hipY - 14); ctx.lineTo(7, hipY - 6); ctx.lineTo(2, hipY - 14); ctx.closePath(); ctx.fill();

    // 头部 + 礼帽绯红帽带 + 反光单边圆镜
    ctx.fillStyle = '#d8e1ed'; ctx.beginPath(); ctx.arc(2, hipY - 76, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#12192b';
    ctx.beginPath(); ctx.roundRect(-25, hipY - 94, 54, 7, 3.5); ctx.fill();
    ctx.beginPath(); ctx.roundRect(-15, hipY - 116, 34, 24, 9); ctx.fill();
    ctx.fillStyle = '#d94444'; ctx.fillRect(-15, hipY - 98, 34, 4.5);
    ctx.fillStyle = '#85c8ff'; ctx.beginPath(); ctx.arc(11, hipY - 77, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd257'; ctx.lineWidth = 1.6; ctx.stroke();

    const hx = 28, hy = hipY - 40;
    const arm = solve2BoneIK(12, hipY - 44, hx, hy, 24, 24, 1);
    drawTaperedLimb(ctx, 12, hipY - 44, arm.jx, arm.jy, 7, 6, '#40568a', '#1d2947');
    drawTaperedLimb(ctx, arm.jx, arm.jy, arm.ex, arm.ey, 6, 5, '#40568a', '#1d2947');

    if (prop === 'house') {
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = k === 2 ? '#ffe578' : '#f2b838';
        ctx.beginPath(); ctx.roundRect(hx - 14, hy - 18 - k * 17, 38, 14, 4); ctx.fill();
        ctx.fillStyle = '#633d08'; ctx.fillRect(hx - 6, hy - 14 - k * 17, 6, 6); ctx.fillRect(hx + 8, hy - 14 - k * 17, 6, 6);
      }
      ctx.fillStyle = '#ff6b57';
      ctx.beginPath(); ctx.moveTo(hx - 19, hy - 54); ctx.lineTo(hx + 5, hy - 76); ctx.lineTo(hx + 29, hy - 54); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(150, 215, 255, 0.28)'; ctx.strokeStyle = 'rgba(205, 238, 255, 0.88)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(hx - 16, hy - 58, 42, 54, 12); ctx.fill(); ctx.stroke();
      for (let s = 0; s < 5; s++) {
        ctx.fillStyle = '#ffe88c';
        ctx.beginPath(); ctx.arc(hx - 4 + (s % 3) * 11, hy - 14 - Math.floor(s / 3) * 16 + Math.sin(t * 4 + s) * 2, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  // 精修版 Kurzgesagt 红玫瑰（带花瓣露珠、花萼叶脉、木纹底座与光学级玻璃罩高光）
  function drawKurzRose(ctx, x, y, sc, t, opts = {}) {
    const bloom = clamp(opts.bloom ?? 1.0);
    const windBend = opts.windBend ?? 0;
    const domeOffsetY = opts.domeOffsetY ?? null;

    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    // 多层车旋核桃木底座
    const wg = ctx.createLinearGradient(-36, 0, 36, 0);
    wg.addColorStop(0, '#4a2817'); wg.addColorStop(0.45, '#965936'); wg.addColorStop(1, '#361c10');
    ctx.fillStyle = wg; ctx.beginPath(); ctx.ellipse(0, 1, 38, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b36f46'; ctx.beginPath(); ctx.ellipse(0, -4, 34, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6b3b22'; ctx.beginPath(); ctx.ellipse(0, -5, 26, 5, 0, 0, Math.PI * 2); ctx.fill();

    const tipX = windBend * 22, tipY = -lerp(66, 88, bloom);
    ctx.strokeStyle = '#2ca666'; ctx.lineWidth = 5.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -5); ctx.quadraticCurveTo(tipX * 0.4, tipY * 0.5, tipX, tipY); ctx.stroke();

    // 带主叶脉的双渐变绿叶
    [[-1, 0.40, -0.65], [1, 0.58, 0.58]].forEach(([sd, frac, rot]) => {
      const lx = tipX * frac * 0.7, ly = tipY * frac;
      ctx.save(); ctx.translate(lx, ly); ctx.rotate(rot + windBend * 0.25);
      const lg = ctx.createLinearGradient(0, 0, sd * 30, -10);
      lg.addColorStop(0, '#1e7d4b'); lg.addColorStop(1, '#63db96');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(sd * 17, -16, sd * 30, -4); ctx.quadraticCurveTo(sd * 15, 11, 0, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(205, 255, 224, 0.45)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(sd * 3, -1); ctx.lineTo(sd * 23, -4); ctx.stroke();
      ctx.restore();
    });

    // 璀璨发光红玫瑰花冠（外/中/内三层渐变花瓣 + 晶莹露珠！）
    ctx.save();
    ctx.translate(tipX, tipY - 6); ctx.rotate(windBend * 0.35);
    const glowR = lerp(26, 58, bloom);
    const rg = ctx.createRadialGradient(0, 0, 4, 0, 0, glowR);
    rg.addColorStop(0, `rgba(255, 118, 134, ${0.50 * bloom})`); rg.addColorStop(1, 'rgba(255, 70, 90, 0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, glowR, 0, Math.PI * 2); ctx.fill();

    const pScale = lerp(0.72, 1.15, bloom); ctx.scale(pScale, pScale);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.2, sp = lerp(7, 14.5, bloom);
      ctx.fillStyle = i % 2 ? '#ad172a' : '#d6243a';
      ctx.beginPath(); ctx.arc(Math.cos(a) * sp, Math.sin(a) * sp * 0.85, 12.5, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.7, sp = lerp(4, 9.5, bloom);
      ctx.fillStyle = '#f54257';
      ctx.beginPath(); ctx.arc(Math.cos(a) * sp, Math.sin(a) * sp * 0.85, 9.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ff7d8c'; ctx.beginPath(); ctx.arc(0, -1, 7.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd1d8'; ctx.beginPath(); ctx.arc(-2, -3, 3.4, 0, Math.PI * 2); ctx.fill();
    // 花瓣上的晶莹小露珠
    ctx.fillStyle = 'rgba(225, 248, 255, 0.9)';
    ctx.beginPath(); ctx.arc(10, 4, 2.2, 0, Math.PI * 2); ctx.arc(-9, -6, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    if (domeOffsetY !== null) {
      ctx.save(); ctx.translate(0, domeOffsetY);
      const gg = ctx.createLinearGradient(-42, -138, 42, 0);
      gg.addColorStop(0, 'rgba(210, 244, 255, 0.36)');
      gg.addColorStop(0.45, 'rgba(180, 225, 255, 0.06)');
      gg.addColorStop(1, 'rgba(225, 248, 255, 0.30)');
      ctx.fillStyle = gg; ctx.strokeStyle = 'rgba(228, 248, 255, 0.86)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-40, -6); ctx.lineTo(-40, -92); ctx.arc(0, -92, 40, Math.PI, 0, false); ctx.lineTo(40, -6); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.68)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, -92, 31, Math.PI * 1.12, Math.PI * 1.44); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-31, -84); ctx.lineTo(-31, -24); ctx.stroke();
      ctx.fillStyle = 'rgba(235, 250, 255, 0.78)'; ctx.beginPath(); ctx.arc(0, -138, 7.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // 维多利亚复古雕花铁艺沙漠孤灯（带阶梯铸铁底座、卷花支架、六角花窗灯笼与摇曳烛火光锥！）
  function drawOrnateLantern(ctx, x, y, sc, t, lit = 1.0) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(sc, sc);

    const flameX = -44, flameY = -282;
    if (lit > 0.02) {
      // 柔和倾斜暖金灯笼体积光锥洒向沙丘！
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const flicker = 0.92 + Math.sin(t * 6.5) * 0.08;
      const cg = ctx.createRadialGradient(flameX, flameY, 10, flameX, flameY, 240 * flicker);
      cg.addColorStop(0, `rgba(255, 242, 175, ${0.92 * lit})`);
      cg.addColorStop(0.32, `rgba(255, 192, 88, ${0.46 * lit})`);
      cg.addColorStop(1, 'rgba(255, 155, 45, 0)');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(flameX, flameY, 240 * flicker, 0, Math.PI * 2); ctx.fill();

      // 向下照射的暖光锥
      const coneG = ctx.createLinearGradient(flameX, flameY, flameX, 18);
      coneG.addColorStop(0, `rgba(255, 224, 128, ${0.26 * lit})`);
      coneG.addColorStop(1, 'rgba(255, 190, 82, 0)');
      ctx.fillStyle = coneG;
      ctx.beginPath(); ctx.moveTo(flameX - 18, flameY + 26); ctx.lineTo(flameX + 18, flameY + 26); ctx.lineTo(flameX + 135, 18); ctx.lineTo(flameX - 135, 18); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // 阶梯铸铁柱座 + 细柱身 + 卷花装饰铁钩
    const ironG = ctx.createLinearGradient(-12, 0, 12, 0);
    ironG.addColorStop(0, '#3a4259'); ironG.addColorStop(0.5, '#1e2436'); ironG.addColorStop(1, '#101420');
    ctx.fillStyle = ironG;
    ctx.beginPath(); ctx.roundRect(-22, -16, 44, 16, 5); ctx.fill();
    ctx.beginPath(); ctx.roundRect(-14, -46, 28, 32, 6); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-6.5, -44); ctx.lineTo(-4.2, -328); ctx.lineTo(4.2, -328); ctx.lineTo(6.5, -44); ctx.closePath(); ctx.fill();

    // 卷花弯臂
    ctx.strokeStyle = '#252c40'; ctx.lineWidth = 7.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -326); ctx.bezierCurveTo(0, -372, -44, -372, -44, -326); ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(-16, -328, 13, Math.PI * 0.2, Math.PI * 1.6); ctx.stroke();

    // 微微摇曳的复古六角玻璃灯笼
    ctx.save();
    ctx.translate(-44, -324);
    ctx.rotate(Math.sin(t * 1.8) * 0.045);
    // 尖顶灯帽
    ctx.fillStyle = '#1f2638';
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(-24, 16); ctx.lineTo(24, 16); ctx.closePath(); ctx.fill();
    // 暖金发光灯芯玻璃窗
    const glassG = ctx.createRadialGradient(0, 40, 4, 0, 40, 32);
    glassG.addColorStop(0, '#fffce0'); glassG.addColorStop(0.6, '#ffcf66'); glassG.addColorStop(1, '#e89228');
    ctx.fillStyle = glassG;
    ctx.beginPath(); ctx.moveTo(-20, 16); ctx.lineTo(20, 16); ctx.lineTo(14, 62); ctx.lineTo(-14, 62); ctx.closePath(); ctx.fill();
    // 精致灯笼铁骨窗格
    ctx.strokeStyle = '#1a2030'; ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(0, 62); ctx.moveTo(-18, 36); ctx.lineTo(18, 36); ctx.stroke();
    ctx.fillStyle = '#1f2638'; ctx.beginPath(); ctx.roundRect(-16, 60, 32, 7, 3); ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function drawWoodenChair(ctx, x, y, sc, rot = 0, dir = 1) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc * dir, sc);
    ctx.strokeStyle = '#63381d'; ctx.fillStyle = '#9c6036'; ctx.lineWidth = 5.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-14, -36); ctx.moveTo(16, 0); ctx.lineTo(14, -36); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-15, -36); ctx.lineTo(-18, -76); ctx.stroke();
    ctx.fillRect(-20, -72, 9, 14); ctx.fillRect(-19, -54, 8, 10);
    ctx.fillStyle = '#bd7d4a'; ctx.beginPath(); ctx.roundRect(-21, -40, 42, 9, 4); ctx.fill();
    ctx.restore();
  }

  function drawBird(ctx, x, y, sc, t, ph = 0, col = '#2c1e38') {
    const flap = Math.sin(t * 11 + ph) * 14;
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, -flap); ctx.quadraticCurveTo(-7, -8 - flap * 0.3, 0, 0);
    ctx.quadraticCurveTo(7, -8 - flap * 0.3, 16, -flap);
    ctx.stroke();
    ctx.restore();
  }

  // 翩翩起舞的暖金小蝴蝶（给麦田增添灵动生机！）
  function drawButterfly(ctx, x, y, sc, t, ph = 0, col = '#ffe082') {
    const flap = Math.abs(Math.sin(t * 14 + ph));
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(-7 * flap, -3, 8 * Math.max(0.2, flap), 5.5, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7 * flap, -3, 8 * Math.max(0.2, flap), 5.5, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  return {
    clamp, lerp, seg, easeOut, easeIO, easeBack, makeRng,
    solve2BoneIK, drawTaperedLimb, createGrainCanvas, blinkAmount,
    drawKurzCloud, drawGodRays, drawFlowingScarf,
    drawKurzPrince, drawKurzFox, drawKurzAdult, drawKurzRose,
    drawOrnateLantern, drawWoodenChair, drawBird, drawButterfly,
  };
})();
