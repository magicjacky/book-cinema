/**
 * TangRig v2.0 — 电影精修青绿国风 × Kurzgesagt 纯代码多关节骨骼动画引擎（《长安的荔枝》专用）
 * 复用 KurzRig.solve2BoneIK / drawTaperedLimb / drawGodRays，提供：
 * 1. drawRibbon: 单体平滑连续梯度飘带网格（彻底告别分段条纹感，真丝绸流动质感！）
 * 2. drawLitchiBranch: 精细带露岭南荔枝枝簇（支持 decayP 0→1 实时腐败变色 + 滴落露珠 + 叶脉）
 * 3. drawTangOfficial: 精修九品小吏李善德（圆领唐袍双层内衬 + 乌纱软脚幞头 + 玉佩革带 + 醉接圣旨/拨算盘/抱冰封瓮/风中回望）
 * 4. drawGallopingHorseAndRider: 雕塑级四足 2-Bone IK 全速疾驰唐代战马 + 伏鞍绯红披风信使（平滑丝绸披风、飞扬鬃尾、鎏金马鞍、飞溅尘烟/水花）
 * 5. drawBambooIceJar: 博物馆级弧形双层竹瓮填冰剖面（竹编肌理、冰晶夹层、内陶瓮红荔枝、寒霜冷雾）
 * 6. drawChanganGate: 重檐庑殿顶唐代朱雀门宏伟建筑群（斗拱飞檐、朱红廊柱、暖金灯笼）
 */
window.TangRig = (() => {
  const R = window.KurzRig;
  const { clamp, lerp, seg, easeOut, easeIO, solve2BoneIK, drawTaperedLimb, blinkAmount } = R;

  // ============ 0. 单体连续平滑丝绸飘带（零分段斑马纹！支持幞头软脚、绯红披风、马鬃马尾！） ============
  function drawRibbon(ctx, ax, ay, len, segs, baseAng, w0, w1, colA, colB, t, wind = 1.0, ph = 0, sheenCol = null) {
    const pts = [{ x: ax, y: ay }];
    let cx = ax, cy = ay;
    const dl = len / segs;
    for (let i = 1; i <= segs; i++) {
      const u = i / segs;
      const a = baseAng + Math.sin(t * 7.8 - i * 0.72 + ph) * 0.28 * wind * (0.28 + u * 0.95);
      cx += Math.cos(a) * dl;
      cy += Math.sin(a) * dl;
      pts.push({ x: cx, y: cy });
    }

    const topEdge = [];
    const botEdge = [];
    for (let i = 0; i <= segs; i++) {
      const pPrev = pts[Math.max(0, i - 1)];
      const pNext = pts[Math.min(segs, i + 1)];
      const dx = pNext.x - pPrev.x, dy = pNext.y - pPrev.y;
      const d = Math.hypot(dx, dy) || 1;
      const nx = -dy / d, ny = dx / d;
      const halfW = lerp(w0, w1, i / segs);
      topEdge.push({ x: pts[i].x + nx * halfW, y: pts[i].y + ny * halfW });
      botEdge.push({ x: pts[i].x - nx * halfW, y: pts[i].y - ny * halfW });
    }

    ctx.save();
    const g = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[segs].x, pts[segs].y);
    g.addColorStop(0, colA);
    g.addColorStop(1, colB);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(topEdge[0].x, topEdge[0].y);
    for (let i = 1; i <= segs; i++) {
      const prev = topEdge[i - 1], cur = topEdge[i];
      ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + cur.x) * 0.5, (prev.y + cur.y) * 0.5);
    }
    ctx.lineTo(topEdge[segs].x, topEdge[segs].y);
    ctx.lineTo(botEdge[segs].x, botEdge[segs].y);
    for (let i = segs - 1; i >= 0; i--) {
      const next = botEdge[i + 1], cur = botEdge[i];
      ctx.quadraticCurveTo(next.x, next.y, (next.x + cur.x) * 0.5, (next.y + cur.y) * 0.5);
    }
    ctx.lineTo(botEdge[0].x, botEdge[0].y);
    ctx.closePath();
    ctx.fill();

    // 柔和丝绸上沿高光丝线
    if (sheenCol) {
      ctx.strokeStyle = sheenCol;
      ctx.lineWidth = Math.max(1.5, w0 * 0.14);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(topEdge[0].x, topEdge[0].y);
      for (let i = 1; i <= segs; i++) ctx.lineTo(topEdge[i].x, topEdge[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ============ 1. 精细岭南带露荔枝枝簇（支持 decayP 0→1 实时氧化腐败变枯 + 晶莹滑落露珠！） ============
  function drawLitchiBranch(ctx, x, y, sc, t, decayP = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    const sway = Math.sin(t * 1.8) * 0.035;
    ctx.rotate(sway);

    ctx.lineCap = 'round';
    const bg = ctx.createLinearGradient(-220, -140, 200, 40);
    bg.addColorStop(0, '#4f3322'); bg.addColorStop(0.5, '#734a31'); bg.addColorStop(1, '#3b2416');
    ctx.strokeStyle = bg; ctx.lineWidth = 22;
    ctx.beginPath(); ctx.moveTo(270, -165); ctx.bezierCurveTo(120, -110, -40, -70, -210, -115); ctx.stroke();
    ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(95, -108); ctx.quadraticCurveTo(35, -35, -30, -12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-60, -90); ctx.quadraticCurveTo(-115, -38, -145, -8); ctx.stroke();

    const leaves = [
      [145, -135, -0.55, 1.1], [65, -118, -2.35, 1.05], [-30, -104, -1.85, 1.15],
      [-135, -112, -2.65, 1.0], [180, -112, 0.42, 0.95], [15, -62, 0.65, 0.92],
      [-95, -54, 2.35, 0.98], [-185, -118, -2.85, 0.88], [105, -75, 0.28, 0.86],
    ];
    leaves.forEach(([lx, ly, rot, ls], idx) => {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot + Math.sin(t * 2.4 + idx) * 0.05);
      ctx.scale(ls, ls);
      const lg = ctx.createLinearGradient(0, 0, 108, 0);
      lg.addColorStop(0, decayP > 0.5 ? '#2c4c34' : '#1b5e36');
      lg.addColorStop(0.6, decayP > 0.5 ? '#486b42' : '#358c52');
      lg.addColorStop(1, decayP > 0.5 ? '#667a48' : '#66b874');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.bezierCurveTo(32, -26, 78, -22, 112, 0); ctx.bezierCurveTo(78, 22, 32, 26, 0, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(220, 250, 210, 0.36)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(96, 0); ctx.stroke();
      ctx.restore();
    });

    const rC = Math.round(lerp(232, 92, decayP));
    const gC = Math.round(lerp(36, 56, decayP));
    const bC = Math.round(lerp(46, 38, decayP));
    const rHi = Math.round(lerp(255, 138, decayP));
    const gHi = Math.round(lerp(116, 88, decayP));
    const bHi = Math.round(lerp(106, 62, decayP));
    const rDk = Math.round(lerp(132, 46, decayP));
    const gDk = Math.round(lerp(14, 28, decayP));
    const bDk = Math.round(lerp(22, 18, decayP));

    const fruits = [
      [110, -2, 54, 95, -102], [28, 38, 60, 32, -55], [-55, 18, 56, -42, -88],
      [-132, 48, 52, -138, -25], [82, 82, 50, 62, -15], [-20, 108, 53, -15, 18], [162, 35, 44, 155, -110],
    ];
    fruits.forEach(([fx, fy, rad, sx, sy], idx) => {
      const shrink = lerp(1.0, 0.88, decayP);
      const r = rad * shrink;
      ctx.strokeStyle = '#5c3c24'; ctx.lineWidth = 4.2;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + fx) * 0.5, (sy + fy) * 0.5 + 8, fx, fy - r * 0.85); ctx.stroke();

      ctx.save(); ctx.translate(fx, fy);
      if (decayP < 0.7) {
        const gl = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 1.45);
        gl.addColorStop(0, `rgba(255, 78, 72, ${0.26 * (1 - decayP)})`); gl.addColorStop(1, 'rgba(255, 60, 60, 0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2); ctx.fill();
      }
      const fg = ctx.createRadialGradient(-r * 0.32, -r * 0.34, r * 0.1, 0, 0, r * 1.15);
      fg.addColorStop(0, `rgb(${rHi},${gHi},${bHi})`);
      fg.addColorStop(0.55, `rgb(${rC},${gC},${bC})`);
      fg.addColorStop(1, `rgb(${rDk},${gDk},${bDk})`);
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.96);
      ctx.bezierCurveTo(r * 1.05, -r * 0.88, r * 1.12, r * 0.45, 0, r * 1.04);
      ctx.bezierCurveTo(-r * 1.12, r * 0.45, -r * 1.05, -r * 0.88, 0, -r * 0.96);
      ctx.closePath(); ctx.fill();

      ctx.fillStyle = `rgba(${rDk},${gDk},${bDk},0.34)`;
      for (let row = -2; row <= 2; row++) {
        const cols = 4 - Math.abs(row);
        for (let col = -cols; col <= cols; col += 2) {
          const px = col * r * 0.17 + (row % 2) * r * 0.08;
          const py = row * r * 0.25;
          if (Math.hypot(px, py) < r * 0.78) {
            ctx.beginPath(); ctx.arc(px, py, r * 0.09, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = `rgba(255, 224, 210, ${0.28 * (1 - decayP * 0.85)})`;
            ctx.beginPath(); ctx.arc(px - 2, py - 2, r * 0.04, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = `rgba(${rDk},${gDk},${bDk},0.34)`;
          }
        }
      }

      if (decayP < 0.75) {
        const fresh = 1 - decayP / 0.75;
        ctx.fillStyle = `rgba(255, 245, 240, ${0.42 * fresh})`;
        ctx.beginPath(); ctx.ellipse(-r * 0.34, -r * 0.32, r * 0.18, r * 0.28, -0.4, 0, Math.PI * 2); ctx.fill();
        if (idx < 3) {
          const dropU = (t * 0.48 + idx * 0.33) % 1;
          const dy = dropU < 0.65 ? lerp(r * 0.25, r * 1.02, dropU / 0.65) : lerp(r * 1.02, r * 3.1, (dropU - 0.65) / 0.35);
          const da = fresh * (dropU > 0.9 ? (1 - dropU) * 10 : 1);
          ctx.fillStyle = `rgba(232, 250, 255, ${0.9 * da})`;
          ctx.beginPath(); ctx.ellipse(r * 0.16, dy, 4.2, 6.8, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    });
    ctx.restore();
  }

  // ============ 2. 电影精修九品小吏李善德多关节骨骼角色 ============
  function drawTangOfficial(ctx, x, y, sc, t, pose = {}) {
    const dir = pose.dir ?? 1;
    const action = pose.action || 'idle';
    const wind = pose.wind ?? 0.6;
    const rimCol = pose.rimCol || 'rgba(255, 214, 138, 0.75)';

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc * dir, sc);

    if (action !== 'abacus' && action !== 'drunk_scroll') {
      const sg = ctx.createRadialGradient(0, 2, 4, 0, 2, 48);
      sg.addColorStop(0, 'rgba(8, 12, 22, 0.44)'); sg.addColorStop(1, 'rgba(8, 12, 22, 0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(0, 2, 48, 11, 0, 0, Math.PI * 2); ctx.fill();
    }

    const uArmL = 36, fArmL = 34;
    let hipX = 0, hipY = -88, lean = 0, headTilt = 0;
    let lHand = { x: -16, y: -78 }, rHand = { x: 24, y: -78 };
    let shock = 0;

    if (action === 'drunk_scroll') {
      const startle = easeOut(seg(t, 14.3, 15.05));
      shock = startle;
      hipY = -62;
      lean = lerp(0.24, -0.05, startle) + Math.sin(t * 2.5) * 0.035 * (1 - startle);
      headTilt = lerp(0.22, -0.09, startle);
      lHand = { x: lerp(28, 40, startle), y: lerp(-68, -94, startle) };
      rHand = { x: lerp(46, 62, startle), y: lerp(-64, -100, startle) };
    } else if (action === 'abacus') {
      hipY = -62;
      lean = 0.22 + Math.sin(t * 2.2) * 0.02;
      headTilt = 0.25 + Math.sin(t * 3.1) * 0.025;
      // 右手紧贴算盘档来回拨珠，左手握笔在账册上书写！
      const abWave = Math.sin(t * 11.5);
      rHand = { x: 64 + abWave * 16, y: -48 + Math.abs(Math.cos(t * 11.5)) * 5 };
      lHand = { x: 34 + Math.cos(t * 5.2) * 8, y: -50 + Math.sin(t * 5.2) * 4 };
    } else if (action === 'pack_jar') {
      const cyc = (t * 1.15) % 1;
      const lift = Math.sin(cyc * Math.PI);
      hipY = -88 + Math.sin(t * 2.6) * 2;
      lean = 0.14 + lift * 0.10;
      headTilt = 0.10 - lift * 0.12;
      lHand = { x: lerp(24, 64, cyc), y: lerp(-82, -124, lift) };
      rHand = { x: lerp(38, 78, cyc), y: lerp(-78, -120, lift) };
    } else {
      hipY = -88 + Math.sin(t * 1.9) * 1.8;
      lean = -0.03;
      headTilt = -0.14 + Math.sin(t * 1.2) * 0.03;
      lHand = { x: -16, y: -74 };
      rHand = { x: 20, y: -80 };
    }

    const torsoH = 54;
    const shX = hipX + Math.sin(lean) * torsoH;
    const shY = hipY - Math.cos(lean) * torsoH;
    const headX = shX + Math.sin(lean + headTilt * 0.5) * 28;
    const headY = shY - Math.cos(lean + headTilt * 0.5) * 28;

    const armBack = solve2BoneIK(shX - 6, shY + 8, lHand.x, lHand.y, uArmL, fArmL, 1);
    const armFront = solve2BoneIK(shX + 6, shY + 8, rHand.x, rHand.y, uArmL, fArmL, 1);

    // 1. 丝滑流线型乌纱幞头软脚双飘带（平滑丝绸网格，绝不分节！）
    drawRibbon(ctx, headX - 18, headY - 12, 74, 7, Math.PI * 0.88, 5.2, 1.8, '#283345', '#0e131c', t, wind + 0.35, 0, 'rgba(140, 168, 204, 0.35)');
    drawRibbon(ctx, headX - 15, headY - 5, 64, 7, Math.PI * 0.96, 4.6, 1.6, '#1f2838', '#0a0d14', t, wind + 0.48, 1.4, 'rgba(130, 158, 194, 0.25)');

    // 2. 后臂广袖（带素白中单袖口）
    drawTaperedLimb(ctx, shX - 6, shY + 8, armBack.jx, armBack.jy, 11, 13.5, '#2d5c55', '#193633');
    drawTaperedLimb(ctx, armBack.jx, armBack.jy, armBack.ex, armBack.ey, 13.5, 8.5, '#2d5c55', '#193633');
    ctx.fillStyle = '#ebbf9a'; ctx.beginPath(); ctx.arc(armBack.ex, armBack.ey, 6.2, 0, Math.PI * 2); ctx.fill();

    // 3. 精修唐代九品青绿圆领襕衫长袍 + 素白内衬 + 蹀躞金扣官带 + 垂坠玉佩！
    if (action !== 'abacus' && action !== 'drunk_scroll') {
      ctx.fillStyle = '#202633';
      ctx.beginPath(); ctx.ellipse(-10, -2, 14, 6.5, 0, 0, Math.PI * 2); ctx.ellipse(14, -2, 14, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d9ccb2';
      ctx.fillRect(-16, -6, 12, 3); ctx.fillRect(8, -6, 12, 3);
    }
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(lean);
    const hemW = Math.sin(t * 4.2) * 7.5 * wind;
    const robeLen = (action === 'abacus' || action === 'drunk_scroll') ? 56 : 84;
    const rg = ctx.createLinearGradient(-30, -56, 32, robeLen);
    rg.addColorStop(0, '#4f8c82'); rg.addColorStop(0.52, '#2d5e57'); rg.addColorStop(1, '#163332');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(-18, -56); ctx.lineTo(18, -56);
    ctx.quadraticCurveTo(29, 0, 33 + hemW * 0.4, robeLen);
    ctx.quadraticCurveTo(0, robeLen + 9, -33 + hemW, robeLen);
    ctx.quadraticCurveTo(-24, 0, -18, -56);
    ctx.closePath(); ctx.fill();

    // 长袍纵褶暗影层次 + 袍底鎏金云纹滚边（电影精修细节！）
    ctx.strokeStyle = 'rgba(12, 28, 30, 0.35)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-4, -10); ctx.quadraticCurveTo(-8, 35, -12 + hemW * 0.5, robeLen - 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, -10); ctx.quadraticCurveTo(14, 35, 16 + hemW * 0.3, robeLen - 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(235, 200, 124, 0.42)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-30 + hemW * 0.9, robeLen - 5); ctx.quadraticCurveTo(0, robeLen + 3, 30 + hemW * 0.4, robeLen - 5); ctx.stroke();

    // 圆领素白中单双层领口 + 黑色革带鎏金带銙 + 垂挂鱼袋玉佩！
    ctx.strokeStyle = '#efe4cc'; ctx.lineWidth = 4.6;
    ctx.beginPath(); ctx.arc(2, -52, 13.5, 0.12, Math.PI - 0.12); ctx.stroke();
    ctx.strokeStyle = '#c9a66b'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(2, -52, 15.8, 0.18, Math.PI - 0.18); ctx.stroke();

    ctx.fillStyle = '#1b1d26'; ctx.beginPath(); ctx.roundRect(-24, -10, 48, 10, 3); ctx.fill();
    ctx.fillStyle = '#ebca7a'; ctx.beginPath(); ctx.roundRect(1, -11, 13, 12, 2.5); ctx.fill();
    ctx.fillStyle = '#c43b30'; ctx.fillRect(-14, -9, 6, 8);
    // 随风轻摆的腰间青玉佩流苏
    const tasX = -10 + Math.sin(t * 4.5) * 4 * wind;
    ctx.strokeStyle = '#d4aa5a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(tasX, 22); ctx.stroke();
    ctx.fillStyle = '#7cd4b8'; ctx.beginPath(); ctx.ellipse(tasX, 24, 4.5, 6.5, 0, 0, Math.PI * 2); ctx.fill();

    // 暖金轮廓光
    ctx.strokeStyle = rimCol; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(18, -54); ctx.quadraticCurveTo(29, 0, 32 + hemW * 0.4, robeLen); ctx.stroke();
    ctx.restore();

    // 4. 精修李善德头面（圆润微红面颊、耳廓、温和沧桑双须、双高光传神眼眸、精致唐代双髻幞头！）
    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate(lean * 0.45 + headTilt);

    // 后耳廓
    ctx.fillStyle = '#dfa880'; ctx.beginPath(); ctx.ellipse(-18, 2, 5.5, 7.5, -0.1, 0, Math.PI * 2); ctx.fill();
    // 面庞细腻体积渐变
    const fg = ctx.createRadialGradient(7, -5, 4, 0, 0, 26);
    fg.addColorStop(0, '#fde4ca'); fg.addColorStop(0.72, '#e8ba92'); fg.addColorStop(1, '#c48d66');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, 0, 23, 0, Math.PI * 2); ctx.fill();
    // 暖橘淡颊红
    ctx.fillStyle = action === 'drunk_scroll' ? 'rgba(232, 92, 76, 0.34)' : 'rgba(235, 132, 108, 0.16)';
    ctx.beginPath(); ctx.ellipse(12, 5, 6.5, 4, 0, 0, Math.PI * 2); ctx.fill();

    // 八字短须 + 下颌精致文官短须
    ctx.fillStyle = '#2d282b';
    ctx.beginPath(); ctx.moveTo(2, 10); ctx.quadraticCurveTo(10, 7.5, 18, 13.5); ctx.quadraticCurveTo(10, 14.2, 2, 12); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(5, 20.5); ctx.quadraticCurveTo(10, 30, 14.5, 20); ctx.closePath(); ctx.fill();
    // 温和坚毅的微扬唇线（gaze 时）或微张惊讶嘴（drunk_scroll 惊醒时）
    if (shock > 0.45) {
      ctx.fillStyle = '#78342e'; ctx.beginPath(); ctx.ellipse(11, 16, 3.2, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    } else if (action === 'gaze') {
      ctx.strokeStyle = '#784838'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(7, 15); ctx.quadraticCurveTo(11, 17, 15, 14.8); ctx.stroke();
    }

    // 眉毛 + 双高光眨眼眼神
    const bl = blinkAmount(t, 0.7);
    const browLift = shock * 4.5;
    ctx.strokeStyle = '#292224'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(1, -9 - browLift); ctx.quadraticCurveTo(6, -12 - browLift, 11, -9 - browLift * 0.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(13, -9 - browLift); ctx.quadraticCurveTo(17, -11 - browLift, 21, -8 - browLift * 0.5); ctx.stroke();

    [6.5, 16.5].forEach((ex, ei) => {
      const er = ei === 0 ? 3.5 : 3.1;
      if (bl > 0.72 && shock < 0.3) {
        ctx.strokeStyle = '#1f1818'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(ex, -2, er, 0.15, Math.PI - 0.15); ctx.stroke();
      } else {
        ctx.fillStyle = '#fffdf8'; ctx.beginPath(); ctx.arc(ex, -2, er + 1.1, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1f1818'; ctx.beginPath(); ctx.arc(ex + 1.0, -2, er * (shock > 0.4 ? 0.70 : 0.88), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ex + 1.9, -3.3, 1.3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.beginPath(); ctx.arc(ex + 0.1, -0.8, 0.7, 0, Math.PI * 2); ctx.fill();
      }
    });

    // 精修唐代乌纱幞头官帽（双髻曲线 + 额边细金线 + 顶部柔和反光！）
    const hatG = ctx.createLinearGradient(-24, -38, 22, -6);
    hatG.addColorStop(0, '#3e4c63'); hatG.addColorStop(0.5, '#1e2636'); hatG.addColorStop(1, '#0d111a');
    ctx.fillStyle = hatG;
    ctx.beginPath();
    ctx.moveTo(-24, -3);
    ctx.quadraticCurveTo(-26, -33, -7, -36);
    ctx.quadraticCurveTo(4, -39, 13, -32);
    ctx.quadraticCurveTo(23, -25, 22, -10);
    ctx.quadraticCurveTo(2, -15, -24, -3);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(245, 206, 124, 0.65)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-22, -5.5); ctx.quadraticCurveTo(0, -14.5, 21, -11); ctx.stroke();
    ctx.restore();

    // 5. 手中道具（冰晶块 / 毛笔） + 前臂垂坠广袖
    if (action === 'pack_jar') {
      const ig = ctx.createLinearGradient(armFront.ex - 14, armFront.ey - 14, armFront.ex + 14, armFront.ey + 14);
      ig.addColorStop(0, '#ecfcff'); ig.addColorStop(1, '#66cbf5');
      ctx.fillStyle = ig; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(armFront.ex - 13, armFront.ey - 13, 26, 26, 5); ctx.fill(); ctx.stroke();
    } else if (action === 'abacus') {
      // 左手握细毛笔
      ctx.strokeStyle = '#6e4424'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(armBack.ex - 6, armBack.ey - 16); ctx.lineTo(armBack.ex + 8, armBack.ey + 12); ctx.stroke();
    }

    drawTaperedLimb(ctx, shX + 6, shY + 8, armFront.jx, armFront.jy, 12.5, 15, '#4c857b', '#27524c');
    drawTaperedLimb(ctx, armFront.jx, armFront.jy, armFront.ex, armFront.ey, 15, 9, '#4c857b', '#27524c');
    // 素白内衬宽袖口 + 暖色手掌
    ctx.fillStyle = '#efe4cc'; ctx.beginPath(); ctx.arc(armFront.ex - 2.5, armFront.ey - 1, 7.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde2c6'; ctx.beginPath(); ctx.arc(armFront.ex + 2.5, armFront.ey + 1, 6.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // ============ 3. 雕塑级四足 2-Bone IK 全速疾驰唐代战马 + 伏鞍绯红披风信使！ ============
  function drawGallopingHorseAndRider(ctx, x, y, sc, t, opts = {}) {
    const speed = opts.speed ?? 14.0;
    const ph = t * speed;
    const isNight = opts.isNight ?? false;
    const rim = isNight ? 'rgba(255, 178, 86, 0.92)' : 'rgba(255, 236, 172, 0.88)';

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);

    const bounceY = Math.sin(ph) * 14 - 12;
    const pitch = Math.cos(ph) * 0.095;

    // 地面柔影
    ctx.fillStyle = isNight ? 'rgba(4, 6, 14, 0.52)' : 'rgba(12, 10, 8, 0.34)';
    ctx.beginPath(); ctx.ellipse(0, 8, 94 - Math.abs(bounceY) * 0.7, 14, 0, 0, Math.PI * 2); ctx.fill();

    // 马蹄激起的滚滚墨金尘烟 + 飞溅石砾与炽烈踏地火星/雨夜水花！
    for (let d = 0; d < 12; d++) {
      const u = (t * 2.7 + d / 12) % 1;
      const dx = lerp(-12, -265, u) - (d % 3) * 18;
      const dy = 5 - Math.sin(u * Math.PI) * (32 + (d % 4) * 14);
      ctx.fillStyle = isNight
        ? (d % 2 === 0 ? `rgba(255, 178, 84, ${(1 - u) * 0.68})` : `rgba(182, 222, 255, ${(1 - u) * 0.52})`)
        : `rgba(240, 222, 184, ${(1 - u) * 0.54})`;
      ctx.beginPath(); ctx.arc(dx, dy, lerp(7, 32, u), 0, Math.PI * 2); ctx.fill();
    }
    // 马蹄踏地溅起的锐利金红摩擦火星与小碎石（速度特效拉满！）
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let sp = 0; sp < 14; sp++) {
      const u = (t * 3.8 + sp * 0.21) % 1;
      const sx = lerp(18 - (sp % 3) * 45, -240 - (sp % 4) * 32, u);
      const sy = 4 - Math.sin(u * Math.PI) * (24 + (sp % 5) * 16);
      const a = (1 - u) * (isNight ? 0.92 : 0.72);
      ctx.strokeStyle = isNight
        ? (sp % 3 === 0 ? `rgba(195, 232, 255, ${a.toFixed(3)})` : `rgba(255, 198, 92, ${a.toFixed(3)})`)
        : `rgba(255, 212, 118, ${a.toFixed(3)})`;
      ctx.lineWidth = lerp(2.8, 0.9, u); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 16 * (1 - u), sy + 5 * (1 - u)); ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(0, bounceY);
    ctx.rotate(pitch);

    const chestX = 48, chestY = -92;
    const rumpX = -52, rumpY = -95;
    const L1 = 44, L2 = 44;

    function drawHorseLeg(sx, sy, legPh, isFront, isFar) {
      const reachX = isFront ? 58 : 62;
      const liftY = isFront ? 36 : 32;
      const fx = sx + Math.cos(legPh) * reachX + (isFront ? 16 : -14);
      const fy = -8 - Math.max(0, Math.sin(legPh)) * liftY;
      const ik = solve2BoneIK(sx, sy, fx, fy, L1, L2, isFront ? 1 : -1);
      const cA = isFar ? (isNight ? '#3d201c' : '#6b331d') : (isNight ? '#6e3828' : '#a84f2b');
      const cB = isFar ? (isNight ? '#241212' : '#421e12') : (isNight ? '#422018' : '#6e2e16');
      // 健硕上腿肌 + 修长下胫骨 + 精致马蹄
      drawTaperedLimb(ctx, sx, sy, ik.jx, ik.jy, isFront ? 16 : 18.5, 9, cA, cB);
      drawTaperedLimb(ctx, ik.jx, ik.jy, ik.ex, ik.ey, 8.2, 5.2, cA, cB);
      ctx.fillStyle = '#181110';
      ctx.beginPath();
      ctx.moveTo(ik.ex - 5, ik.ey - 2); ctx.lineTo(ik.ex + 8, ik.ey - 2);
      ctx.lineTo(ik.ex + 10, ik.ey + 7); ctx.lineTo(ik.ex - 6, ik.ey + 7);
      ctx.closePath(); ctx.fill();
    }

    // 1. 丝滑乌黑飞扬长马尾（单块连续流线网格！）+ 远侧双腿
    drawRibbon(ctx, rumpX - 20, rumpY - 2, 108, 7, Math.PI * 0.90, 14.5, 2.8, '#2b2020', '#0c0809', t, 1.9, 0.4, 'rgba(130, 105, 95, 0.35)');
    drawHorseLeg(rumpX + 6, rumpY + 14, ph + 0.38, false, true);
    drawHorseLeg(chestX - 6, chestY + 16, ph + 3.18, true, true);

    // 2. 雕塑级唐代健硕枣红骏马躯干（饱满胸肌与臀部弧线，非直线木棍！）
    const bodyG = ctx.createLinearGradient(rumpX - 24, rumpY - 34, chestX + 30, chestY + 34);
    bodyG.addColorStop(0, isNight ? '#7c3f2e' : '#c25e34');
    bodyG.addColorStop(0.55, isNight ? '#592b22' : '#964222');
    bodyG.addColorStop(1, isNight ? '#331715' : '#5e2512');
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.moveTo(rumpX - 22, rumpY - 6);
    ctx.bezierCurveTo(rumpX - 20, rumpY - 40, rumpX + 26, rumpY - 36, 0, -114);
    ctx.bezierCurveTo(chestX - 18, -118, chestX + 28, chestY - 34, chestX + 28, chestY + 4);
    ctx.bezierCurveTo(chestX + 22, chestY + 36, chestX - 18, chestY + 32, 0, -68);
    ctx.bezierCurveTo(rumpX + 16, -64, rumpX - 26, rumpY + 28, rumpX - 22, rumpY - 6);
    ctx.closePath();
    ctx.fill();
    // 战马健硕肩臀高光柔泽 + 鎏金胸带缨穗（雕塑级立体质感！）
    ctx.fillStyle = isNight ? 'rgba(255, 188, 110, 0.16)' : 'rgba(255, 234, 178, 0.22)';
    ctx.beginPath(); ctx.ellipse(chestX - 2, chestY - 6, 20, 11, -0.35, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(rumpX + 4, rumpY - 10, 22, 12, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e6b858'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-4, -108); ctx.quadraticCurveTo(32, -88, chestX + 24, chestY - 4); ctx.stroke();
    ctx.fillStyle = '#e02f26'; ctx.beginPath(); ctx.arc(chestX + 20, chestY + 2, 5.5, 0, Math.PI * 2); ctx.fill();

    // 强健拱起马颈 + 丝滑迎风飘扬黑马鬃！
    const headX = chestX + 54, headY = chestY - 56 + Math.sin(ph) * 6;
    drawRibbon(ctx, chestX + 14, chestY - 30, 68, 6, Math.PI * 0.94, 12, 2.5, '#261b1b', '#0d090a', t, 2.0, 1.8, 'rgba(130, 100, 90, 0.3)');
    const neckG = ctx.createLinearGradient(chestX, chestY - 12, headX, headY + 12);
    neckG.addColorStop(0, isNight ? '#7c3f2e' : '#c46036');
    neckG.addColorStop(1, isNight ? '#4a221c' : '#7d3419');
    ctx.fillStyle = neckG;
    ctx.beginPath();
    ctx.moveTo(chestX - 4, chestY - 22);
    ctx.quadraticCurveTo(chestX + 22, chestY - 54, headX - 10, headY - 6);
    ctx.lineTo(headX - 4, headY + 14);
    ctx.quadraticCurveTo(chestX + 34, chestY - 6, chestX + 24, chestY + 14);
    ctx.closePath();
    ctx.fill();

    // 雕塑级马首（清晰额骨、微收口吻、尖耳、明眸、鎏金笼头嚼环！）
    ctx.save(); ctx.translate(headX, headY); ctx.rotate(0.46 + Math.sin(ph) * 0.06);
    const hg = ctx.createLinearGradient(-16, -15, 38, 16);
    hg.addColorStop(0, isNight ? '#874532' : '#cf693c'); hg.addColorStop(1, isNight ? '#452019' : '#7a3318');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(-14, -13);
    ctx.quadraticCurveTo(6, -16, 36, -5);
    ctx.quadraticCurveTo(41, 2, 34, 9);
    ctx.quadraticCurveTo(10, 14, -12, 13);
    ctx.quadraticCurveTo(-20, 0, -14, -13);
    ctx.closePath(); ctx.fill();
    // 尖挺双耳
    ctx.beginPath(); ctx.moveTo(-10, -11); ctx.lineTo(-19, -29); ctx.lineTo(-2, -13); ctx.closePath(); ctx.fill();
    // 鼻孔与眼睛
    ctx.fillStyle = '#241210'; ctx.beginPath(); ctx.ellipse(31, 0, 2.8, 1.8, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff9e6'; ctx.beginPath(); ctx.arc(4, -5, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#181010'; ctx.beginPath(); ctx.arc(5, -5, 2.1, 0, Math.PI * 2); ctx.fill();
    // 皮革笼头 + 黄铜嚼环
    ctx.strokeStyle = '#2e1a12'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-8, -11); ctx.lineTo(-4, 12); ctx.moveTo(22, -7); ctx.lineTo(20, 10); ctx.stroke();
    ctx.strokeStyle = '#ffd56e'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(21, 9, 4.5, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    // 3. 近侧双腿 + 唐代锦绣绯红雕鞍与鎏金马镫
    drawHorseLeg(rumpX - 4, rumpY + 14, ph, false, false);
    drawHorseLeg(chestX + 6, chestY + 16, ph + 2.75, true, false);

    ctx.fillStyle = '#c4261f';
    ctx.beginPath(); ctx.roundRect(-24, -120, 50, 24, 9); ctx.fill();
    ctx.strokeStyle = '#ffd56e'; ctx.lineWidth = 3; ctx.stroke();

    // 4. 伏鞍狂飙唐代信使（平滑丝绸绯红大披风 + 斜背贴朱封荔枝竹筒 + 唐代斗笠巾帻 + 紧拉缰绳！）
    const riderX = -2, riderY = -114;
    // 主绯红丝绸大披风 + 里层暗红飘角（双层丝滑网格，视觉震撼度拉满！）
    drawRibbon(ctx, riderX - 8, riderY - 32, 138, 8, Math.PI * 0.94, 21, 5, '#eb372c', '#991510', t, 2.15, 0.2, 'rgba(255, 198, 128, 0.55)');
    drawRibbon(ctx, riderX - 6, riderY - 24, 112, 7, Math.PI * 1.02, 13, 3, '#b81f1a', '#630d0b', t, 2.35, 1.1, null);

    // 信使紧夹马腹的腿靴与前倾劲装躯干
    drawTaperedLimb(ctx, riderX + 2, riderY - 2, riderX + 12, riderY + 30, 11, 7.5, '#2b3e57', '#152030');
    ctx.fillStyle = '#181416'; ctx.beginPath(); ctx.ellipse(riderX + 14, riderY + 34, 9, 4.5, 0.2, 0, Math.PI * 2); ctx.fill();
    drawTaperedLimb(ctx, riderX - 4, riderY - 2, riderX + 28, riderY - 36, 16, 13.5, '#3b5775', '#1d2f45');

    // 斜背鲜荔枝双层竹筒（醒目金竹 + 朱红加急封条！）
    ctx.save(); ctx.translate(riderX - 8, riderY - 32); ctx.rotate(-0.55);
    const tg = ctx.createLinearGradient(-10, 0, 10, 0);
    tg.addColorStop(0, '#a67632'); tg.addColorStop(0.5, '#e8bc66'); tg.addColorStop(1, '#8c5f22');
    ctx.fillStyle = tg; ctx.beginPath(); ctx.roundRect(-10, -28, 20, 56, 5); ctx.fill();
    ctx.fillStyle = '#d92922'; ctx.fillRect(-10, -7, 20, 14);
    ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = 1.6; ctx.strokeRect(-10, -7, 20, 14);
    ctx.restore();

    // 信使头面与精编竹斗笠（风中飒爽侠气！）
    ctx.fillStyle = '#f5cca6'; ctx.beginPath(); ctx.arc(riderX + 36, riderY - 47, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1b2230'; ctx.beginPath(); ctx.arc(riderX + 34, riderY - 50, 13.5, Math.PI * 0.85, Math.PI * 2.15); ctx.fill();
    // 尖顶斗笠檐（瞬间辨认江湖急递信使！）
    ctx.save(); ctx.translate(riderX + 35, riderY - 56); ctx.rotate(0.18);
    const hatG = ctx.createLinearGradient(-28, 0, 28, 0);
    hatG.addColorStop(0, '#8c612c'); hatG.addColorStop(0.5, '#dfb062'); hatG.addColorStop(1, '#70491c');
    ctx.fillStyle = hatG;
    ctx.beginPath(); ctx.moveTo(-29, 4); ctx.quadraticCurveTo(0, -19, 29, 4); ctx.quadraticCurveTo(0, 8, -29, 4); ctx.closePath(); ctx.fill();
    ctx.restore();

    // 紧拉缰绳前臂与皮革缰绳
    drawTaperedLimb(ctx, riderX + 24, riderY - 34, riderX + 54, riderY - 26, 8, 6.2, '#476a8c', '#22364d');
    ctx.strokeStyle = '#ffd56e'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(riderX + 56, riderY - 26); ctx.lineTo(headX + 18, headY + 16); ctx.stroke();

    // 整体高光轮廓提亮
    ctx.strokeStyle = rim; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(rumpX - 8, rumpY - 28); ctx.quadraticCurveTo(0, -124, chestX + 22, chestY - 24); ctx.stroke();

    ctx.restore();
    ctx.restore();
  }

  // ============ 4. 博物馆级弧形双层竹瓮填冰剖面（竹编肌理 + 冰晶夹层 + 内陶瓮红荔枝 + 寒霜雾！） ============
  function drawBambooIceJar(ctx, x, y, sc, t, fillProg = 1.0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);

    ctx.fillStyle = 'rgba(6, 10, 18, 0.48)';
    ctx.beginPath(); ctx.ellipse(0, 126, 148, 22, 0, 0, Math.PI * 2); ctx.fill();

    // 略带饱满弧度的外层编织竹瓮轮廓
    const og = ctx.createLinearGradient(-140, 0, 140, 0);
    og.addColorStop(0, '#8a5d26'); og.addColorStop(0.35, '#dfb15e'); og.addColorStop(0.68, '#cfa04c'); og.addColorStop(1, '#70491c');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.moveTo(-124, -118); ctx.lineTo(124, -118);
    ctx.quadraticCurveTo(152, 0, 128, 122);
    ctx.lineTo(-128, 122);
    ctx.quadraticCurveTo(-152, 0, -124, -118);
    ctx.closePath(); ctx.fill();

    // 三道深棕编织竹篾腰箍
    ctx.fillStyle = '#573612';
    [[-136, -80, 272], [-144, 0, 288], [-136, 80, 272]].forEach(([bx, by, bw]) => {
      ctx.beginPath(); ctx.roundRect(bx, by - 7, bw, 14, 4); ctx.fill();
    });

    // 剖面内腔深冷蓝寒冰室
    const cg = ctx.createLinearGradient(0, -104, 0, 108);
    cg.addColorStop(0, '#183d54'); cg.addColorStop(1, '#0b1e2e');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.roundRect(-114, -102, 228, 208, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(148, 232, 255, 0.45)'; ctx.lineWidth = 2.5; ctx.stroke();

    // 夹层晶莹发光冰块逐块填满！
    const iceCols = [-92, -68, 68, 92];
    const totalIce = 20;
    const litIce = Math.floor(clamp(fillProg) * totalIce);
    for (let i = 0; i < litIce; i++) {
      const ix = iceCols[i % 4] + Math.sin(i * 3.1) * 4;
      const iy = 84 - Math.floor(i / 4) * 38;
      ctx.save(); ctx.translate(ix, iy); ctx.rotate(Math.sin(i * 2.3) * 0.22);
      const ig = ctx.createLinearGradient(-14, -14, 14, 14);
      ig.addColorStop(0, '#eefcff'); ig.addColorStop(0.55, '#86deff'); ig.addColorStop(1, '#3aa3de');
      ctx.fillStyle = ig; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.roundRect(-14, -14, 28, 28, 5); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // 内层红陶密封小瓮 + 里面鲜红带叶荔枝！
    const pg = ctx.createLinearGradient(-56, 0, 56, 0);
    pg.addColorStop(0, '#6e3422'); pg.addColorStop(0.5, '#ba6041'); pg.addColorStop(1, '#542517');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.roundRect(-56, -72, 112, 174, 18); ctx.fill();
    ctx.fillStyle = '#3b8c52';
    ctx.beginPath(); ctx.ellipse(-28, -86, 16, 6, -0.4, 0, Math.PI * 2); ctx.ellipse(26, -88, 15, 6, 0.4, 0, Math.PI * 2); ctx.fill();
    [[-18, -76], [16, -78], [0, -92]].forEach(([lx, ly]) => {
      const lg = ctx.createRadialGradient(lx - 5, ly - 5, 2, lx, ly, 18);
      lg.addColorStop(0, '#ff7873'); lg.addColorStop(0.6, '#e0212b'); lg.addColorStop(1, '#850d15');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, 17, 0, Math.PI * 2); ctx.fill();
    });

    // 寒冰冷雾 + 四芒冰晶星辉（晶莹剔透视觉特效！）
    for (let m = 0; m < 7; m++) {
      const u = (t * 0.55 + m / 7) % 1;
      const mx = Math.sin(u * 4 + m * 2) * 92;
      const my = lerp(-40, -182, u);
      ctx.fillStyle = `rgba(180, 242, 255, ${Math.sin(u * Math.PI) * 0.30 * clamp(fillProg)})`;
      ctx.beginPath(); ctx.arc(mx, my, lerp(18, 46, u), 0, Math.PI * 2); ctx.fill();
    }
    if (window.VfxKit && fillProg > 0.15) {
      [[-86, 48, 0], [88, 12, 1.3], [-72, -32, 2.5], [76, -64, 3.8], [0, -108, 4.9]].forEach(([sx, sy, ph], idx) => {
        if (idx / 5 > fillProg) return;
        const pulse = 0.4 + 0.6 * Math.abs(Math.sin(t * 3.8 + ph));
        window.VfxKit.drawSparkleStar(ctx, sx, sy, 14 * pulse, 'rgba(220, 252, 255, 0.92)', t * 0.7 + ph);
      });
    }

    // 竹盖（悬空等待填冰，满冰后缓缓合拢！）
    const lidLift = fillProg < 0.88 ? 68 : lerp(68, 0, (fillProg - 0.88) / 0.12);
    ctx.save(); ctx.translate(0, -126 - lidLift);
    ctx.fillStyle = og; ctx.beginPath(); ctx.roundRect(-142, -16, 284, 28, 10); ctx.fill();
    ctx.strokeStyle = '#573612'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(0, -16, 28, Math.PI, 0); ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  // ============ 5. 宏伟重檐庑殿顶唐代长安朱雀门城楼群 ============
  function drawChanganGate(ctx, x, y, sc, t, isNight = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);

    const wg = ctx.createLinearGradient(0, -110, 0, 0);
    wg.addColorStop(0, isNight ? '#3a3c4f' : '#8f7d65');
    wg.addColorStop(1, isNight ? '#1e202e' : '#594b3b');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(-420, 0); ctx.lineTo(-395, -118); ctx.lineTo(395, -118); ctx.lineTo(420, 0); ctx.closePath(); ctx.fill();
    for (let bx = -385; bx <= 365; bx += 38) ctx.fillRect(bx, -134, 22, 18);

    [-125, 0, 125].forEach((ax) => {
      const ag = ctx.createLinearGradient(ax, -78, ax, 0);
      ag.addColorStop(0, '#140c0a'); ag.addColorStop(1, isNight ? '#7a441a' : '#3a2212');
      ctx.fillStyle = ag;
      ctx.beginPath(); ctx.moveTo(ax - 34, 0); ctx.lineTo(ax - 34, -48); ctx.arc(ax, -48, 34, Math.PI, 0); ctx.lineTo(ax + 34, 0); ctx.closePath(); ctx.fill();
    });

    function drawTangRoof(rw, rh, ry, c1, c2, ridgeCol) {
      const rg = ctx.createLinearGradient(0, ry - rh, 0, ry);
      rg.addColorStop(0, c1); rg.addColorStop(1, c2);
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(-rw, ry + 8);
      ctx.quadraticCurveTo(-rw * 0.55, ry - rh * 0.25, -rw * 0.58, ry - rh);
      ctx.lineTo(rw * 0.58, ry - rh);
      ctx.quadraticCurveTo(rw * 0.55, ry - rh * 0.25, rw, ry + 8);
      ctx.quadraticCurveTo(0, ry - 4, -rw, ry + 8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = ridgeCol;
      ctx.fillRect(-rw * 0.58, ry - rh - 8, rw * 1.16, 10);
      // 唐代屋脊双端上翘鎏金鸱吻兽首 + 瓦垄细肋线！
      [-rw * 0.58, rw * 0.58].forEach((cx, ci) => {
        const sgn = ci === 0 ? -1 : 1;
        ctx.beginPath();
        ctx.moveTo(cx, ry - rh + 2);
        ctx.quadraticCurveTo(cx + sgn * 14, ry - rh - 18, cx - sgn * 4, ry - rh - 22);
        ctx.quadraticCurveTo(cx - sgn * 10, ry - rh - 8, cx, ry - rh + 2);
        ctx.closePath(); ctx.fill();
      });
      ctx.strokeStyle = 'rgba(255, 224, 152, 0.16)'; ctx.lineWidth = 1.6;
      for (let tx = -rw * 0.52; tx <= rw * 0.52; tx += 22) {
        ctx.beginPath(); ctx.moveTo(tx, ry - rh + 4); ctx.lineTo(tx * 1.38, ry + 2); ctx.stroke();
      }
    }

    const wallRed = isNight ? '#5e1a18' : '#a62620';
    const roofDark1 = isNight ? '#1c2838' : '#2d4554';
    const roofDark2 = isNight ? '#0e1520' : '#182833';
    const goldRidge = isNight ? '#d99e3b' : '#ffe082';

    [-310, 310].forEach((tx) => {
      ctx.fillStyle = wallRed; ctx.fillRect(tx - 52, -195, 104, 78);
      ctx.save(); ctx.translate(tx, 0); drawTangRoof(84, 52, -195, roofDark1, roofDark2, goldRidge); ctx.restore();
    });

    // 中央第一层大殿朱红回廊 + 鎏金斗拱横枋 + 暖光宫窗！
    ctx.fillStyle = wallRed; ctx.fillRect(-205, -212, 410, 94);
    ctx.fillStyle = isNight ? '#3d1010' : '#631512'; ctx.fillRect(-190, -200, 380, 74);
    for (let wx = -155; wx <= 155; wx += 45) {
      ctx.fillStyle = isNight ? 'rgba(255, 206, 118, 0.72)' : 'rgba(255, 226, 154, 0.42)';
      ctx.fillRect(wx - 10, -182, 20, 38);
    }
    for (let px = -180; px <= 180; px += 45) {
      ctx.fillStyle = isNight ? '#8c2822' : '#d63a2e'; ctx.fillRect(px - 5, -212, 10, 94);
      ctx.fillStyle = '#e8bd68'; ctx.fillRect(px - 10, -212, 20, 9); // 鎏金斗拱托座
    }
    drawTangRoof(275, 62, -212, roofDark1, roofDark2, goldRidge);

    ctx.fillStyle = wallRed; ctx.fillRect(-135, -335, 270, 72);
    for (let wx = -92; wx <= 92; wx += 46) {
      ctx.fillStyle = isNight ? 'rgba(255, 210, 124, 0.78)' : 'rgba(255, 232, 168, 0.48)';
      ctx.fillRect(wx - 9, -315, 18, 34);
    }
    for (let px = -115; px <= 115; px += 46) {
      ctx.fillStyle = isNight ? '#9e3228' : '#e04236'; ctx.fillRect(px - 4.5, -335, 9, 72);
      ctx.fillStyle = '#ffe082'; ctx.fillRect(px - 9, -335, 18, 8);
    }
    drawTangRoof(195, 68, -335, isNight ? '#6e4c1d' : '#d99b38', isNight ? '#38250e' : '#8c5616', '#ffea9e');

    [-190, -68, 68, 190].forEach((lx, i) => {
      const sway = Math.sin(t * 2.2 + i) * 3;
      const lg = ctx.createRadialGradient(lx + sway, -142, 4, lx + sway, -142, isNight ? 96 : 54);
      lg.addColorStop(0, 'rgba(255, 224, 128, 0.94)'); lg.addColorStop(0.4, 'rgba(255, 140, 48, 0.38)'); lg.addColorStop(1, 'rgba(255, 120, 30, 0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx + sway, -142, isNight ? 96 : 54, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e63a28'; ctx.beginPath(); ctx.ellipse(lx + sway, -142, 11, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe588'; ctx.fillRect(lx + sway - 6, -157, 12, 4); ctx.fillRect(lx + sway - 6, -128, 12, 4);
    });

    ctx.restore();
  }

  return {
    drawRibbon, drawLitchiBranch, drawTangOfficial,
    drawGallopingHorseAndRider, drawBambooIceJar, drawChanganGate,
  };
})();
