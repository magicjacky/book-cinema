/**
 * VfxKit v1.0 — BookCinema 通用电影级纯代码视觉特效引擎（可跨四风格复用）
 * 提供：变形宽银幕镜头眩光、叉状分形闪电、袅袅盘旋香烟、朱砂/能量冲击波爆发、
 * 雨滴水花涟漪、千里江山飞瀑、破风气流缎带、景深前景呼啸剪影、霜晶闪耀等。
 */
window.VfxKit = (() => {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);

  // 1. 电影变形宽银幕镜头眩光（水平光条 + 轴向虚化光斑群，使用 lighter 叠加绝美通透！）
  function drawLensFlare(ctx, sx, sy, cx, cy, colStr = '255, 224, 152', intensity = 0.75) {
    if (intensity <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // 水平宽银幕拉丝光斑 (Anamorphic streak)
    const sw = 680 * intensity;
    const sg = ctx.createLinearGradient(sx - sw, sy, sx + sw, sy);
    sg.addColorStop(0, `rgba(${colStr}, 0)`);
    sg.addColorStop(0.35, `rgba(${colStr}, ${(0.14 * intensity).toFixed(3)})`);
    sg.addColorStop(0.5, `rgba(255, 250, 232, ${(0.42 * intensity).toFixed(3)})`);
    sg.addColorStop(0.65, `rgba(${colStr}, ${(0.14 * intensity).toFixed(3)})`);
    sg.addColorStop(1, `rgba(${colStr}, 0)`);
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(sx, sy, sw, 14 * intensity + 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // 沿光学中轴排列的 5 枚彩色柔焦光斑（红金/暖琥珀/淡青色散！）
    const ghosts = [
      { k: 0.35, r: 46, a: 0.14, c: colStr },
      { k: 0.72, r: 24, a: 0.18, c: '255, 188, 120' },
      { k: 1.15, r: 78, a: 0.09, c: '168, 224, 240' },
      { k: 1.55, r: 34, a: 0.13, c: '255, 210, 140' },
      { k: 1.92, r: 105, a: 0.06, c: colStr },
    ];
    const vx = cx - sx, vy = cy - sy;
    ghosts.forEach((gh) => {
      const gx = sx + vx * gh.k;
      const gy = sy + vy * gh.k;
      const gg = ctx.createRadialGradient(gx, gy, gh.r * 0.2, gx, gy, gh.r);
      gg.addColorStop(0, `rgba(${gh.c}, ${(gh.a * 0.6 * intensity).toFixed(3)})`);
      gg.addColorStop(0.75, `rgba(${gh.c}, ${(gh.a * intensity).toFixed(3)})`);
      gg.addColorStop(1, `rgba(${gh.c}, 0)`);
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(gx, gy, gh.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
  }

  // 2. 分形叉状暴雨闪电（带主干 + 2 支分叉 + 青白外发光！）
  function drawLightningBolt(ctx, x1, y1, x2, y2, seed, alpha) {
    if (alpha <= 0.02) return;
    let s = (seed * 9301 + 49297) % 233280;
    const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };

    const segs = 11;
    const pts = [{ x: x1, y: y1 }];
    for (let i = 1; i < segs; i++) {
      const u = i / segs;
      const jitter = (rnd() - 0.5) * 115 * Math.sin(u * Math.PI);
      pts.push({ x: lerp(x1, x2, u) + jitter, y: lerp(y1, y2, u) + (rnd() - 0.5) * 24 });
    }
    pts.push({ x: x2, y: y2 });

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    const drawPath = (arr, lw, col, blur) => {
      ctx.strokeStyle = col; ctx.lineWidth = lw;
      ctx.shadowColor = 'rgba(130, 195, 255, 0.95)'; ctx.shadowBlur = blur;
      ctx.beginPath();
      arr.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
    };

    drawPath(pts, 11, `rgba(128, 192, 255, ${(alpha * 0.42).toFixed(3)})`, 26);
    drawPath(pts, 4.2, `rgba(218, 240, 255, ${(alpha * 0.85).toFixed(3)})`, 12);
    drawPath(pts, 2.0, `rgba(255, 255, 255, ${alpha.toFixed(3)})`, 4);

    // 两条斜叉分支电弧
    [3, 6].forEach((bi, idx) => {
      const b0 = pts[bi];
      const dir = idx === 0 ? -1 : 1;
      const br = [b0];
      let bx = b0.x, by = b0.y;
      for (let k = 1; k <= 4; k++) {
        bx += dir * (28 + rnd() * 34);
        by += 36 + rnd() * 28;
        br.push({ x: bx, y: by });
      }
      drawPath(br, 2.2, `rgba(195, 228, 255, ${(alpha * 0.72).toFixed(3)})`, 10);
    });
    ctx.restore();
  }

  // 3. 袅袅盘旋的丝绸青烟/檀香（用于书房铜炉、熄火烽火台余烟、荔枝香气！）
  function drawIncenseSmoke(ctx, x, y, t, height = 190, colRgb = '238, 226, 206', alpha = 0.42, strands = 2) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let s = 0; s < strands; s++) {
      const steps = 18;
      for (let i = 0; i < steps - 1; i++) {
        const u0 = i / (steps - 1), u1 = (i + 1) / (steps - 1);
        const w0 = Math.sin(u0 * 5.2 - t * 2.2 + s * 2.1) * (10 + u0 * 32) + u0 * 18;
        const w1 = Math.sin(u1 * 5.2 - t * 2.2 + s * 2.1) * (10 + u1 * 32) + u1 * 18;
        const a = Math.sin(u0 * Math.PI) * alpha * (1 - u0 * 0.45);
        ctx.strokeStyle = `rgba(${colRgb}, ${a.toFixed(3)})`;
        ctx.lineWidth = lerp(2.5, 18, u0);
        ctx.beginPath();
        ctx.moveTo(x + w0, y - u0 * height);
        ctx.lineTo(x + w1, y - u1 * height);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 4. 双环冲击波 + 径向飞溅火星/墨滴爆发（落印、拍案、驿站点亮、竹瓮封盖共用！）
  function drawShockwaveBurst(ctx, x, y, p, ringRgb = '255, 212, 118', sparkRgb = '255, 236, 168', count = 16, maxR = 135) {
    if (p <= 0.01 || p >= 0.99) return;
    const ep = easeOut(p);
    const fade = 1 - p;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(x, y);

    // 主外冲击光环
    ctx.strokeStyle = `rgba(${ringRgb}, ${(fade * 0.85).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.2, 6.5 * fade);
    ctx.beginPath(); ctx.arc(0, 0, lerp(16, maxR, ep), 0, Math.PI * 2); ctx.stroke();

    // 延迟内余波环
    if (p > 0.12) {
      const ep2 = easeOut((p - 0.12) / 0.88);
      ctx.strokeStyle = `rgba(${sparkRgb}, ${((1 - ep2) * 0.55).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, 3.2 * (1 - ep2));
      ctx.beginPath(); ctx.arc(0, 0, lerp(10, maxR * 0.72, ep2), 0, Math.PI * 2); ctx.stroke();
    }

    // 径向放射星火线 + 微光粒子
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.sin(i * 4.3) * 0.18;
      const dist = lerp(18, maxR * (0.75 + (i % 3) * 0.22), ep);
      const len = lerp(24, 4, p) * (0.7 + (i % 2) * 0.45);
      ctx.strokeStyle = `rgba(${sparkRgb}, ${(fade * 0.92).toFixed(3)})`;
      ctx.lineWidth = lerp(3.4, 1.0, p);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * dist, Math.sin(ang) * dist);
      ctx.lineTo(Math.cos(ang) * Math.max(4, dist - len), Math.sin(ang) * Math.max(4, dist - len));
      ctx.stroke();
    }
    ctx.restore();
  }

  // 5. 千里江山图动态银练飞瀑（层叠流水线 + 山脚腾起水雾！）
  function drawWaterfall(ctx, x, y, w, h, t, alpha = 0.75) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, 'rgba(240, 250, 255, 0.85)');
    g.addColorStop(0.7, 'rgba(196, 232, 235, 0.55)');
    g.addColorStop(1, 'rgba(240, 248, 250, 0.08)');
    ctx.fillStyle = g;
    ctx.fillRect(x - w / 2, y, w, h);

    // 向下奔涌的高光水流丝
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    for (let i = 0; i < 4; i++) {
      const sx = x - w * 0.36 + (i / 3) * w * 0.72;
      const sy = y + ((t * 140 + i * 53) % h);
      const sh = Math.min(28, y + h - sy);
      ctx.fillRect(sx - 1.5, sy, 3, sh);
    }

    // 瀑底翻滚白色水雾团
    for (let m = 0; m < 4; m++) {
      const mx = x + Math.sin(t * 2.2 + m * 1.7) * (w * 0.85);
      const my = y + h - 4 + Math.cos(t * 1.9 + m) * 5;
      const mg = ctx.createRadialGradient(mx, my, 2, mx, my, w * 1.1);
      mg.addColorStop(0, 'rgba(245, 252, 255, 0.52)'); mg.addColorStop(1, 'rgba(245, 252, 255, 0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, w * 1.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // 6. 雨夜青石路水洼涟漪 + 马蹄踏溅水花冠！
  function drawRainPuddleRipples(ctx, W, yMin, yMax, t, count = 18, colRgb = '190, 218, 248') {
    ctx.save();
    for (let i = 0; i < count; i++) {
      const u = (t * 1.35 + i * 0.37) % 1;
      const rx = ((i * 293 + Math.floor(t * 1.35 + i * 0.37) * 197) % (W - 80)) + 40;
      const ry = yMin + ((i * 71) % Math.max(1, yMax - yMin));
      const a = (1 - u) * 0.45;
      ctx.strokeStyle = `rgba(${colRgb}, ${a.toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(rx, ry, lerp(4, 34, u), lerp(1.5, 8.5, u), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 7. 疾驰破风气流缎带（环绕骏马与信使的丝滑空气动力学白金流线！）
  function drawWindSlipstream(ctx, x, y, len, amp, t, col = 'rgba(255, 244, 210, 0.38)', lw = 2.6) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const g = ctx.createLinearGradient(x, y, x - len, y);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.25, col);
    g.addColorStop(0.75, col);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = g; ctx.lineWidth = lw; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      const px = x - u * len;
      const py = y + Math.sin(u * 6.5 - t * 14) * amp * Math.sin(u * Math.PI);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 8. 极速景深前景剪影掠过（路边驿站赤旗、古松枝梢高速扫过镜头前景，拉满电影纵深与速度感！）
  function drawForegroundSpeedPass(ctx, W, H, dt, speed = 1550) {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const span = W + 1100;
      const px = span - (((dt * speed + i * (span / 3)) % span));
      const x = px - 300;
      if (x < -280 || x > W + 280) continue;
      if (i % 2 === 0) {
        // 呼啸掠过的唐代驿站绯红急递招旗杆前景暗影！
        ctx.fillStyle = 'rgba(18, 12, 10, 0.72)';
        ctx.fillRect(x - 7, H - 360, 14, 370);
        ctx.fillStyle = 'rgba(138, 22, 18, 0.68)';
        ctx.beginPath();
        ctx.moveTo(x - 6, H - 348);
        ctx.quadraticCurveTo(x - 95, H - 332 + Math.sin(dt * 18) * 16, x - 165, H - 310);
        ctx.lineTo(x - 138, H - 255);
        ctx.quadraticCurveTo(x - 75, H - 270, x - 6, H - 252);
        ctx.closePath(); ctx.fill();
      } else {
        // 前景底部掠过的深色灌木/松枝暗角剪影
        ctx.fillStyle = 'rgba(12, 22, 18, 0.76)';
        ctx.beginPath();
        ctx.ellipse(x, H + 12, 130, 88, -0.15, 0, Math.PI * 2);
        ctx.ellipse(x + 85, H + 20, 95, 68, 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 9. 闪耀星芒冰晶/金星四芒星（用于冰瓮寒芒、金句流光、太阳微光！）
  function drawSparkleStar(ctx, x, y, r, col = 'rgba(220, 252, 255, 0.92)', rot = 0) {
    if (r <= 0.5) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.12, -r * 0.12, r, 0);
    ctx.quadraticCurveTo(r * 0.12, r * 0.12, 0, r);
    ctx.quadraticCurveTo(-r * 0.12, r * 0.12, -r, 0);
    ctx.quadraticCurveTo(-r * 0.12, -r * 0.12, 0, -r);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  return {
    drawLensFlare,
    drawLightningBolt,
    drawIncenseSmoke,
    drawShockwaveBurst,
    drawWaterfall,
    drawRainPuddleRipples,
    drawWindSlipstream,
    drawForegroundSpeedPass,
    drawSparkleStar,
  };
})();
