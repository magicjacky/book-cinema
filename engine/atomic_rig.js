/**
 * AtomicRig v1.5 — 暗黑赛博科技 × Kurzgesagt 多关节骨骼主角 + 纯代码 3D 透视冰块/黄金柱/陀飞轮引擎
 * 既可叠加 Blender 5.3 真光追 3D 序列帧，也可在无 Blender 电脑上 100% 纯代码渲染震撼暗黑 3D 科幻视觉！
 */
window.AtomicRig = (() => {
  const R = window.KurzRig;
  const { clamp, lerp, solve2BoneIK, drawTaperedLimb, blinkAmount } = R;

  function drawModernHero(ctx, x, y, sc, t, pose = {}) {
    const dir = pose.dir ?? 1;
    const action = pose.action || 'idle';
    const rimCol = pose.rimCol || 'rgba(104, 224, 255, 0.88)';
    const accentCol = pose.accentCol || '#ffd25a';
    const jacketTop = pose.jacketTop || '#2b4d70';
    const jacketBot = pose.jacketBot || '#15273d';
    const pantsTop = pose.pantsTop || '#1f283b';
    const pantsBot = pose.pantsBot || '#101624';
    const shoeCol = pose.shoeCol || '#e8f4ff';
    const runSpd = pose.runSpd ?? 11.5;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc * dir, sc);

    const sg = ctx.createRadialGradient(0, 3, 4, 0, 3, 48);
    sg.addColorStop(0, 'rgba(6, 12, 24, 0.65)'); sg.addColorStop(1, 'rgba(6, 12, 24, 0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(0, 3, 48, 10, 0, 0, Math.PI * 2); ctx.fill();

    const thighL = 42, shinL = 42, uArmL = 33, fArmL = 32;
    let hipX = 0, hipY = -82, lean = 0, headTilt = 0;
    let lFoot = { x: -12, y: 0 }, rFoot = { x: 14, y: 0 };
    let lHand = { x: -16, y: -74 }, rHand = { x: 20, y: -74 };
    let mood = 'focus';

    if (action === 'run') {
      const ph = t * runSpd;
      hipY = -80 - Math.abs(Math.sin(ph)) * 14;
      lean = 0.28 + Math.sin(ph * 2) * 0.04;
      headTilt = -0.10;
      const strideX = 48, liftY = 34;
      rFoot = { x: Math.sin(ph) * strideX, y: -Math.max(0, Math.cos(ph)) * liftY };
      lFoot = { x: Math.sin(ph + Math.PI) * strideX, y: -Math.max(0, Math.cos(ph + Math.PI)) * liftY };
      rHand = { x: 14 + Math.sin(ph + Math.PI) * 38, y: -96 + Math.cos(ph + Math.PI) * 18 };
      lHand = { x: 14 + Math.sin(ph) * 38, y: -96 + Math.cos(ph) * 18 };
      mood = 'focus';
    } else if (action === 'wakeup') {
      hipY = -56;
      const str = 0.5 + 0.5 * Math.sin(t * 2.6);
      lean = lerp(0.08, -0.18, str); headTilt = lerp(0.12, -0.22, str);
      lFoot = { x: 18, y: 0 }; rFoot = { x: 30, y: 0 };
      lHand = { x: lerp(-12, -26, str), y: lerp(-112, -162, str) };
      rHand = { x: lerp(18, 28, str), y: lerp(-112, -166, str) };
      mood = 'tired';
    } else if (action === 'read') {
      hipY = -58;
      lean = 0.24 + Math.sin(t * 1.8) * 0.02; headTilt = 0.26 + Math.sin(t * 2.6) * 0.03;
      lFoot = { x: 16, y: 0 }; rFoot = { x: 26, y: 0 };
      const flip = Math.sin(t * 4.2);
      lHand = { x: 34, y: -74 }; rHand = { x: 46 + flip * 10, y: -76 - Math.max(0, flip) * 14 };
      mood = 'focus';
    } else if (action === 'check_days') {
      const tap = Math.sin(t * 4.6);
      hipY = -82 + Math.sin(t * 2.1) * 1.8; lean = 0.06; headTilt = -0.06;
      lFoot = { x: -11, y: 0 }; rFoot = { x: 14, y: 0 };
      lHand = { x: -18, y: -78 }; rHand = { x: 46 + Math.max(0, tap) * 16, y: -114 + Math.sin(t * 2.3) * 10 };
      mood = 'focus';
    } else if (action === 'heat_dial') {
      hipY = -81 + Math.sin(t * 2.0) * 1.5; lean = 0.14; headTilt = -0.04 + Math.sin(t * 1.6) * 0.04;
      lFoot = { x: -12, y: 0 }; rFoot = { x: 18, y: 0 };
      lHand = { x: -12, y: -76 }; rHand = { x: 48 + Math.cos(t * 3.4) * 6, y: -96 + Math.sin(t * 3.4) * 6 };
      mood = 'awe';
    } else if (action === 'slump') {
      const ph = t * 3.6;
      hipY = -78 + Math.abs(Math.sin(ph)) * 3; lean = 0.34; headTilt = 0.32;
      lFoot = { x: Math.sin(ph) * 18, y: -Math.max(0, Math.cos(ph)) * 6 };
      rFoot = { x: Math.sin(ph + Math.PI) * 18, y: -Math.max(0, Math.cos(ph + Math.PI)) * 6 };
      lHand = { x: 12, y: -56 }; rHand = { x: 24, y: -54 };
      mood = 'tired';
    } else if (action === 'conduct') {
      const wave = Math.sin(t * 2.4);
      hipY = -82 + Math.sin(t * 1.8) * 2; lean = -0.04; headTilt = -0.10 + Math.sin(t * 1.3) * 0.03;
      lFoot = { x: -14, y: 0 }; rFoot = { x: 16, y: 0 };
      lHand = { x: -34 - wave * 8, y: -118 + wave * 12 }; rHand = { x: 52 + wave * 10, y: -128 - wave * 12 };
      mood = 'joy';
    }

    const torsoH = 48;
    const shX = hipX + Math.sin(lean) * torsoH;
    const shY = hipY - Math.cos(lean) * torsoH;
    const headX = shX + Math.sin(lean + headTilt * 0.5) * 26;
    const headY = shY - Math.cos(lean + headTilt * 0.5) * 26;

    const legBack = solve2BoneIK(hipX - 4, hipY, lFoot.x, lFoot.y, thighL, shinL, -1);
    const legFront = solve2BoneIK(hipX + 4, hipY, rFoot.x, rFoot.y, thighL, shinL, -1);
    const armBack = solve2BoneIK(shX - 5, shY + 6, lHand.x, lHand.y, uArmL, fArmL, 1);
    const armFront = solve2BoneIK(shX + 5, shY + 6, rHand.x, rHand.y, uArmL, fArmL, 1);

    drawTaperedLimb(ctx, shX - 5, shY + 6, armBack.jx, armBack.jy, 8.5, 7, '#1d3652', '#102033');
    drawTaperedLimb(ctx, armBack.jx, armBack.jy, armBack.ex, armBack.ey, 7, 5.5, '#1d3652', '#102033');
    ctx.fillStyle = '#e2b591'; ctx.beginPath(); ctx.arc(armBack.ex, armBack.ey, 5.6, 0, Math.PI * 2); ctx.fill();

    drawTaperedLimb(ctx, hipX - 4, hipY, legBack.jx, legBack.jy, 11, 7.5, '#171f30', '#0c111c');
    drawTaperedLimb(ctx, legBack.jx, legBack.jy, legBack.ex, legBack.ey, 7.5, 5.5, '#171f30', '#0c111c');
    ctx.save(); ctx.translate(legBack.ex, legBack.ey);
    ctx.fillStyle = '#a8bdd4'; ctx.beginPath(); ctx.roundRect(-7, -5, 22, 9, 4); ctx.fill();
    ctx.fillStyle = accentCol; ctx.fillRect(-5, 2, 18, 2.5);
    ctx.restore();

    ctx.save(); ctx.translate(hipX, hipY); ctx.rotate(lean);
    const tg = ctx.createLinearGradient(-16, -50, 18, 4);
    tg.addColorStop(0, jacketTop); tg.addColorStop(1, jacketBot);
    ctx.fillStyle = tg; ctx.beginPath(); ctx.roundRect(-16, -50, 32, 54, 12); ctx.fill();
    ctx.strokeStyle = accentCol; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(8, -46); ctx.lineTo(8, 2); ctx.stroke();
    ctx.fillStyle = '#0f1726'; ctx.beginPath(); ctx.roundRect(-14, -52, 26, 9, 4); ctx.fill();
    ctx.strokeStyle = rimCol; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(15, -46); ctx.lineTo(15, 1); ctx.stroke();
    ctx.restore();

    drawTaperedLimb(ctx, hipX + 4, hipY, legFront.jx, legFront.jy, 11.5, 8, pantsTop, pantsBot);
    drawTaperedLimb(ctx, legFront.jx, legFront.jy, legFront.ex, legFront.ey, 8, 5.8, pantsTop, pantsBot);
    ctx.save(); ctx.translate(legFront.ex, legFront.ey);
    ctx.fillStyle = shoeCol; ctx.beginPath(); ctx.roundRect(-7, -5, 23, 9.5, 4.5); ctx.fill();
    ctx.fillStyle = accentCol; ctx.fillRect(-5, 2, 19, 2.8);
    ctx.restore();

    ctx.save(); ctx.translate(headX, headY); ctx.rotate(lean * 0.4 + headTilt);
    ctx.fillStyle = '#dfa983'; ctx.beginPath(); ctx.ellipse(-16, 2, 4.8, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    const fg = ctx.createRadialGradient(6, -4, 4, 0, 0, 24);
    fg.addColorStop(0, '#fde5cb'); fg.addColorStop(0.75, '#e8ba93'); fg.addColorStop(1, '#bf8963');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, 0, 21.5, 0, Math.PI * 2); ctx.fill();

    const hairFly = action === 'run' ? Math.sin(t * runSpd * 2) * 3 : Math.sin(t * 2.4) * 1.2;
    const hg = ctx.createLinearGradient(-22, -26, 22, 4);
    hg.addColorStop(0, '#2e3b52'); hg.addColorStop(0.6, '#172030'); hg.addColorStop(1, '#0c111c');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(-2, -4, 22.5, Math.PI * 0.78, Math.PI * 2.02);
    ctx.quadraticCurveTo(22, -16, 12, -14); ctx.quadraticCurveTo(2, -19, -8, -11); ctx.quadraticCurveTo(-18, -8, -22, 4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(4, -24); ctx.quadraticCurveTo(20, -28 + hairFly, 25, -14 + hairFly); ctx.quadraticCurveTo(12, -16, 4, -24); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rimCol; ctx.lineWidth = 2.0; ctx.beginPath(); ctx.arc(-1, -4, 22, -Math.PI * 0.72, -Math.PI * 0.08); ctx.stroke();

    const bl = blinkAmount(t, 0.4);
    ctx.strokeStyle = '#1b2230'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    if (mood === 'tired') { ctx.beginPath(); ctx.moveTo(2, -9); ctx.lineTo(10, -7); ctx.moveTo(13, -7); ctx.lineTo(20, -9); ctx.stroke(); }
    else { ctx.beginPath(); ctx.moveTo(2, -9); ctx.quadraticCurveTo(6, -11.5, 10, -9); ctx.moveTo(13, -9); ctx.quadraticCurveTo(17, -11, 20, -8.5); ctx.stroke(); }
    [6.5, 16].forEach((ex, ei) => {
      const er = ei === 0 ? 3.3 : 2.9;
      if (bl > 0.72) { ctx.strokeStyle = '#181c26'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(ex, -2, er, 0.15, Math.PI - 0.15); ctx.stroke(); }
      else {
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ex, -2, er + 0.9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#141a26'; ctx.beginPath(); ctx.arc(ex + 0.9, -2, er * 0.85, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ex + 1.6, -3.1, 1.2, 0, Math.PI * 2); ctx.fill();
      }
    });
    ctx.strokeStyle = '#784638'; ctx.lineWidth = 2;
    if (mood === 'joy') { ctx.beginPath(); ctx.arc(11, 8, 5, 0.15, Math.PI - 0.15); ctx.stroke(); }
    else if (mood === 'awe') { ctx.fillStyle = '#783c34'; ctx.beginPath(); ctx.arc(11, 10, 2.8, 0, Math.PI * 2); ctx.fill(); }
    else if (mood === 'tired') { ctx.beginPath(); ctx.moveTo(7, 11); ctx.quadraticCurveTo(11, 8.5, 15, 11); ctx.stroke(); }
    else { ctx.beginPath(); ctx.moveTo(7, 10); ctx.lineTo(15, 9.5); ctx.stroke(); }
    ctx.restore();

    drawTaperedLimb(ctx, shX + 5, shY + 6, armFront.jx, armFront.jy, 9.2, 7.6, jacketTop, jacketBot);
    drawTaperedLimb(ctx, armFront.jx, armFront.jy, armFront.ex, armFront.ey, 7.6, 5.8, jacketTop, jacketBot);
    ctx.fillStyle = accentCol; ctx.beginPath(); ctx.arc(armFront.ex - 3, armFront.ey - 1, 5.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde2c6'; ctx.beginPath(); ctx.arc(armFront.ex + 1.5, armFront.ey + 1, 5.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 纯代码 3D 透视折射冰块 & 碎裂晶体（无 Blender 时自动替代，100% 零依赖！）
  function drawIceCube3D(ctx, cx, cy, size, t, shatterP = 0) {
    ctx.save(); ctx.translate(cx, cy);
    // 内部脉动发光金核
    const pulse = 1 + Math.sin(t * 4.5) * 0.08 + shatterP * 0.25;
    const cg = ctx.createRadialGradient(0, 0, 8, 0, 0, size * 0.65 * pulse);
    cg.addColorStop(0, 'rgba(255, 250, 224, 0.98)');
    cg.addColorStop(0.35, 'rgba(255, 198, 84, 0.68)');
    cg.addColorStop(1, 'rgba(255, 160, 48, 0)');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, size * 0.65 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff8dc'; ctx.beginPath(); ctx.arc(0, 0, size * 0.22 * pulse, 0, Math.PI * 2); ctx.fill();

    if (shatterP < 0.02) {
      const s = size * 0.52, sk = size * 0.16;
      const gF = ctx.createLinearGradient(-s, -s, s, s);
      gF.addColorStop(0, 'rgba(195, 240, 255, 0.42)'); gF.addColorStop(0.5, 'rgba(92, 188, 226, 0.22)'); gF.addColorStop(1, 'rgba(42, 118, 162, 0.46)');
      ctx.fillStyle = gF; ctx.strokeStyle = 'rgba(210, 248, 255, 0.78)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-s, -s, s * 2, s * 2, 14); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(220, 248, 255, 0.26)';
      ctx.beginPath(); ctx.moveTo(-s + 8, -s); ctx.lineTo(-s + sk, -s - sk * 0.7); ctx.lineTo(s + sk, -s - sk * 0.7); ctx.lineTo(s - 8, -s); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(65, 152, 198, 0.34)';
      ctx.beginPath(); ctx.moveTo(s, -s + 8); ctx.lineTo(s + sk, -s - sk * 0.7 + 8); ctx.lineTo(s + sk, s - sk * 0.7); ctx.lineTo(s, s - 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      // 36 块多面体冰晶子弹时间炸裂飞散！
      const ep = 1 - Math.pow(1 - clamp(shatterP), 2.2);
      for (let i = 0; i < 36; i++) {
        const ang = (i / 36) * Math.PI * 2 + Math.sin(i * 5.7) * 0.35;
        const dist = lerp(size * 0.18, size * (1.2 + (i % 5) * 0.32), ep);
        const sx = Math.cos(ang) * dist, sy = Math.sin(ang) * dist * 0.78;
        const sr = 18 + (i % 4) * 12;
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(t * (1.5 + (i % 3)) + i);
        const sg = ctx.createLinearGradient(-sr, -sr, sr, sr);
        sg.addColorStop(0, 'rgba(232, 252, 255, 0.88)'); sg.addColorStop(0.5, 'rgba(110, 212, 248, 0.55)'); sg.addColorStop(1, 'rgba(32, 92, 138, 0.75)');
        ctx.fillStyle = sg; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(0, -sr); ctx.lineTo(sr * 0.8, -sr * 0.2); ctx.lineTo(sr * 0.4, sr * 0.9); ctx.lineTo(-sr * 0.7, sr * 0.4); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // 纯代码 3D 指数黄金柱群（无 Blender 时自动绘制 40 根拉丝鎏金复利柱！）
  function drawCompoundPillars3D(ctx, x0, x1, baseY, maxH, count, prog, t) {
    ctx.save();
    const w = (x1 - x0) / count;
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1);
      const h = lerp(18, maxH, Math.pow(u, 2.25)) * clamp(prog * 1.4 - u * 0.35);
      if (h < 4) continue;
      const px = x0 + i * w;
      const g = ctx.createLinearGradient(px, baseY - h, px, baseY);
      g.addColorStop(0, '#ffe494'); g.addColorStop(0.35, '#d49a38'); g.addColorStop(1, '#4a2b0d');
      ctx.fillStyle = g;
      ctx.fillRect(px + 2, baseY - h, w - 5, h);
      ctx.fillStyle = '#fff2c2';
      ctx.fillRect(px + 2, baseY - h, w - 5, 5);
    }
    ctx.restore();
  }

  // 纯代码 3D 旋转黄金陀飞轮系统巨环（无 Blender 时自动驱动！）
  function drawTourbillonRings3D(ctx, cx, cy, rad, t) {
    ctx.save(); ctx.translate(cx, cy);
    const rings = [
      { rx: rad, ry: rad * 0.96, rot: t * 0.35, w: 9, col: '#e8b954' },
      { rx: rad * 0.78, ry: rad * 0.32, rot: -t * 0.65 + 0.5, w: 7, col: '#ffd978' },
      { rx: rad * 0.58, ry: rad * 0.84, rot: t * 0.82 - 0.8, w: 6, col: '#a8d8ff' },
      { rx: rad * 0.40, ry: rad * 0.20, rot: -t * 1.15 + 1.2, w: 5, col: '#fff2c2' },
    ];
    rings.forEach((rg) => {
      ctx.save(); ctx.rotate(rg.rot);
      ctx.strokeStyle = rg.col; ctx.lineWidth = rg.w;
      ctx.shadowColor = rg.col; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.ellipse(0, 0, rg.rx, rg.ry, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    });
    const cg = ctx.createRadialGradient(0, 0, 8, 0, 0, rad * 0.25);
    cg.addColorStop(0, '#fff9e6'); cg.addColorStop(0.5, 'rgba(255, 206, 98, 0.7)'); cg.addColorStop(1, 'rgba(255, 180, 64, 0)');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, rad * 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  return { drawModernHero, drawIceCube3D, drawCompoundPillars3D, drawTourbillonRings3D };
})();
