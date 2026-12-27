/**
 * OfficeRig v1.0 — Vox 瑞士国际主义编辑部 × 多关节骨骼职场戏剧双人引擎（《金字塔原理》专用）
 * 复用 KurzRig.solve2BoneIK / drawTaperedLimb / blinkAmount，塑造两位一眼辨识的现代职场主角：
 * 1. presenter（蓝衬衫红领带汇报员工）：慌乱比划撒稿冒汗 / 自信执红点指挥棒 / 分拣三大支柱 / 沉稳三点一击必杀
 * 2. boss（深炭西装眼镜老板）：皱眉频频抬腕看表踱步 / 举手喊停发问 / 豁然开朗灯泡闪亮频频点头竖拇指！
 */
window.OfficeRig = (() => {
  const R = window.KurzRig;
  const { clamp, lerp, solve2BoneIK, drawTaperedLimb, blinkAmount } = R;

  function drawOfficeChar(ctx, x, y, sc, t, opts = {}) {
    const role = opts.role || 'presenter'; // 'presenter' | 'boss'
    const dir = opts.dir ?? 1;
    const action = opts.action || 'idle';
    const isBoss = role === 'boss';

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc * dir, sc);

    // 柔和报纸墨影接地椭圆
    ctx.fillStyle = 'rgba(18, 21, 28, 0.16)';
    ctx.beginPath(); ctx.ellipse(0, 3, 46, 10, 0, 0, Math.PI * 2); ctx.fill();

    const thighL = 42, shinL = 42, uArmL = 33, fArmL = 31;
    let hipX = 0, hipY = -82, lean = 0, headTilt = 0;
    let lFoot = { x: -13, y: 0 }, rFoot = { x: 14, y: 0 };
    let lHand = { x: -16, y: -76 }, rHand = { x: 20, y: -76 };
    let mood = 'neutral'; // 'panic' | 'frown' | 'confident' | 'approve'
    let showPointer = false, showPapers = false, showWatch = false, showThumbsUp = false;

    if (action === 'ramble_panic') {
      const flail = Math.sin(t * 10.5);
      hipY = -82 + Math.abs(Math.sin(t * 5.2)) * 3;
      lean = 0.16 + Math.sin(t * 5.2) * 0.05;
      headTilt = 0.08 + Math.cos(t * 6.4) * 0.06;
      lFoot = { x: -14, y: 0 }; rFoot = { x: 18, y: 0 };
      lHand = { x: 26 + flail * 18, y: -112 - Math.cos(t * 10.5) * 18 };
      rHand = { x: 48 - flail * 20, y: -96 + Math.sin(t * 10.5) * 22 };
      mood = 'panic'; showPapers = true;
    } else if (action === 'watch_frown') {
      const look = 0.5 + 0.5 * Math.sin(t * 2.6);
      hipY = -83;
      lean = -0.04;
      headTilt = lerp(0.05, 0.28, look);
      // 右脚不耐烦地轻点地板！
      const tap = Math.max(0, Math.sin(t * 9.5)) * 6;
      lFoot = { x: -14, y: 0 }; rFoot = { x: 18, y: -tap };
      lHand = { x: -8, y: -82 };
      rHand = { x: lerp(22, 34, look), y: lerp(-88, -110, look) };
      mood = 'frown'; showWatch = true;
    } else if (action === 'halt_question') {
      hipY = -83;
      lean = 0.08;
      headTilt = -0.04;
      lFoot = { x: -16, y: 0 }; rFoot = { x: 18, y: 0 };
      lHand = { x: -14, y: -84 };
      rHand = { x: 58, y: -122 + Math.sin(t * 7) * 4 };
      mood = 'frown';
    } else if (action === 'pointer_present') {
      hipY = -82 + Math.sin(t * 2.1) * 1.5;
      lean = -0.03;
      headTilt = -0.10;
      lFoot = { x: -13, y: 0 }; rFoot = { x: 16, y: 0 };
      lHand = { x: -18, y: -78 };
      rHand = { x: 52, y: -138 + Math.sin(t * 2.8) * 6 };
      mood = 'confident'; showPointer = true;
    } else if (action === 'sort_pillars') {
      const sw = Math.sin(t * 3.8);
      hipY = -82 + Math.sin(t * 2.4) * 2;
      lean = sw * 0.06;
      headTilt = -0.06;
      lFoot = { x: -15, y: 0 }; rFoot = { x: 17, y: 0 };
      lHand = { x: -34 + sw * 14, y: -115 - Math.abs(sw) * 10 };
      rHand = { x: 46 + sw * 14, y: -122 + Math.abs(sw) * 8 };
      mood = 'confident';
    } else if (action === 'confident_pitch') {
      const beat = Math.sin(t * 4.5);
      hipY = -82 + Math.sin(t * 2.2) * 1.5;
      lean = 0.04;
      headTilt = -0.04;
      lFoot = { x: -13, y: 0 }; rFoot = { x: 16, y: 0 };
      lHand = { x: -12, y: -82 };
      rHand = { x: 48, y: -116 + beat * 8 };
      mood = 'confident';
    } else if (action === 'approve_nod') {
      const nod = Math.sin(t * 5.2);
      hipY = -83;
      lean = 0.05;
      headTilt = nod * 0.14;
      lFoot = { x: -14, y: 0 }; rFoot = { x: 16, y: 0 };
      lHand = { x: -14, y: -82 };
      rHand = { x: 50, y: -118 + nod * 5 };
      mood = 'approve'; showThumbsUp = true;
    }

    const torsoH = 49;
    const shX = hipX + Math.sin(lean) * torsoH;
    const shY = hipY - Math.cos(lean) * torsoH;
    const headX = shX + Math.sin(lean + headTilt * 0.5) * 26;
    const headY = shY - Math.cos(lean + headTilt * 0.5) * 26;

    const legBack = solve2BoneIK(hipX - 4, hipY, lFoot.x, lFoot.y, thighL, shinL, -1);
    const legFront = solve2BoneIK(hipX + 4, hipY, rFoot.x, rFoot.y, thighL, shinL, -1);
    const armBack = solve2BoneIK(shX - 5, shY + 6, lHand.x, lHand.y, uArmL, fArmL, 1);
    const armFront = solve2BoneIK(shX + 5, shY + 6, rHand.x, rHand.y, uArmL, fArmL, 1);

    const topColA = isBoss ? '#2d3444' : '#3a78e0';
    const topColB = isBoss ? '#181c26' : '#1b4cb8';
    const botColA = isBoss ? '#222733' : '#263147';
    const botColB = isBoss ? '#11141c' : '#131926';
    const skinHi = '#fde4ca', skinMid = '#e9bb94';

    // 1. 后臂 + 后腿
    drawTaperedLimb(ctx, shX - 5, shY + 6, armBack.jx, armBack.jy, 8.5, 7, topColB, '#10141e');
    drawTaperedLimb(ctx, armBack.jx, armBack.jy, armBack.ex, armBack.ey, 7, 5.5, topColB, '#10141e');
    ctx.fillStyle = skinMid; ctx.beginPath(); ctx.arc(armBack.ex, armBack.ey, 5.5, 0, Math.PI * 2); ctx.fill();

    // 慌乱撒稿飞纸道具（左手攥着一叠散乱报表！）
    if (showPapers) {
      ctx.save(); ctx.translate(armBack.ex + 4, armBack.ey - 10); ctx.rotate(-0.35 + Math.sin(t * 14) * 0.2);
      ctx.fillStyle = '#fffdf8'; ctx.strokeStyle = '#12151c'; ctx.lineWidth = 2;
      ctx.fillRect(-14, -22, 26, 32); ctx.strokeRect(-14, -22, 26, 32);
      ctx.fillStyle = '#e63b28'; ctx.fillRect(-9, -15, 16, 3);
      ctx.fillStyle = '#6e7485'; ctx.fillRect(-9, -8, 14, 2.5); ctx.fillRect(-9, -2, 16, 2.5);
      ctx.restore();
    }

    drawTaperedLimb(ctx, hipX - 4, hipY, legBack.jx, legBack.jy, 11, 7.5, botColB, '#0a0d14');
    drawTaperedLimb(ctx, legBack.jx, legBack.jy, legBack.ex, legBack.ey, 7.5, 5.5, botColB, '#0a0d14');
    ctx.fillStyle = '#161922'; ctx.beginPath(); ctx.roundRect(legBack.ex - 6, legBack.ey - 4, 21, 8.5, 3); ctx.fill();

    // 2. 躯干（瑞士编辑部高对比轮廓 + 精致领带/西装翻领！）
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(lean);
    const tg = ctx.createLinearGradient(-16, -50, 18, 4);
    tg.addColorStop(0, topColA); tg.addColorStop(1, topColB);
    ctx.fillStyle = tg;
    ctx.beginPath(); ctx.roundRect(-16, -50, 32, 54, 11); ctx.fill();
    ctx.strokeStyle = '#12151c'; ctx.lineWidth = 2.4; ctx.stroke();

    if (isBoss) {
      // 老板 V 字白衬衫内领 + 金色细领带 + 西装金扣
      ctx.fillStyle = '#fffdf8';
      ctx.beginPath(); ctx.moveTo(2, -50); ctx.lineTo(14, -50); ctx.lineTo(8, -22); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd233';
      ctx.beginPath(); ctx.moveTo(7, -46); ctx.lineTo(10, -46); ctx.lineTo(11, -24); ctx.lineTo(8, -19); ctx.lineTo(6, -24); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd233'; ctx.beginPath(); ctx.arc(4, -10, 2.6, 0, Math.PI * 2); ctx.arc(4, 0, 2.6, 0, Math.PI * 2); ctx.fill();
    } else {
      // 汇报员工醒目瑞士红领带 + 胸袋工牌
      ctx.fillStyle = '#fffdf8';
      ctx.beginPath(); ctx.moveTo(-2, -50); ctx.lineTo(14, -50); ctx.lineTo(8, -42); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e63b28';
      ctx.beginPath(); ctx.moveTo(6, -46); ctx.lineTo(10, -46); ctx.lineTo(12, -12); ctx.lineTo(8, -5); ctx.lineTo(4, -12); ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    // 3. 近侧腿与皮鞋
    drawTaperedLimb(ctx, hipX + 4, hipY, legFront.jx, legFront.jy, 11.5, 8, botColA, botColB);
    drawTaperedLimb(ctx, legFront.jx, legFront.jy, legFront.ex, legFront.ey, 8, 5.8, botColA, botColB);
    ctx.fillStyle = '#12151c'; ctx.beginPath(); ctx.roundRect(legFront.ex - 6, legFront.ey - 4, 22, 9, 3.5); ctx.fill();

    // 4. 精修表情头部（员工利落短发 & 冒汗 / 老板银鬓背头 & 标志性方框眼镜！）
    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate(lean * 0.4 + headTilt);

    ctx.fillStyle = '#dfa983'; ctx.beginPath(); ctx.ellipse(-16, 2, 4.8, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    const fg = ctx.createRadialGradient(6, -4, 4, 0, 0, 24);
    fg.addColorStop(0, skinHi); fg.addColorStop(0.75, skinMid); fg.addColorStop(1, '#c7936c');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#12151c'; ctx.lineWidth = 2.2; ctx.stroke();

    // 发型区分
    ctx.fillStyle = isBoss ? '#3b4252' : '#1b2333';
    ctx.beginPath();
    ctx.arc(-2, -4, 22.8, Math.PI * 0.80, Math.PI * 2.02);
    ctx.quadraticCurveTo(22, -16, 10, -14);
    ctx.quadraticCurveTo(0, -19, -10, -10);
    ctx.quadraticCurveTo(-18, -8, -22, 4);
    ctx.closePath(); ctx.fill();
    if (isBoss) {
      // 老板成熟银灰鬓角
      ctx.fillStyle = '#aeb6c4'; ctx.fillRect(-14, -8, 6, 10);
    } else {
      // 员工活泼翘起呆毛
      ctx.beginPath(); ctx.moveTo(4, -24); ctx.quadraticCurveTo(18, -32, 23, -17); ctx.quadraticCurveTo(12, -18, 4, -24); ctx.closePath(); ctx.fill();
    }

    // 表情眉毛 + 眼睛 + 老板黑框眼镜
    const bl = blinkAmount(t, isBoss ? 1.1 : 0.3);
    ctx.strokeStyle = '#12151c'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    if (mood === 'frown') {
      ctx.beginPath(); ctx.moveTo(1, -11); ctx.lineTo(10, -7.5); ctx.moveTo(13, -7.5); ctx.lineTo(21, -11); ctx.stroke();
    } else if (mood === 'panic') {
      ctx.beginPath(); ctx.moveTo(1, -8); ctx.lineTo(10, -12.5); ctx.moveTo(13, -12.5); ctx.lineTo(20, -8); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(2, -10); ctx.quadraticCurveTo(6, -13, 10, -10); ctx.moveTo(13, -10); ctx.quadraticCurveTo(17, -12.5, 20, -9.5); ctx.stroke();
    }

    [6.5, 16.2].forEach((ex, ei) => {
      const er = ei === 0 ? 3.4 : 3.0;
      if (bl > 0.75 && mood !== 'panic') {
        ctx.strokeStyle = '#12151c'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(ex, -2, er, 0.15, Math.PI - 0.15); ctx.stroke();
      } else {
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ex, -2, er + 1.0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#12151c'; ctx.beginPath(); ctx.arc(ex + 0.9, -2, er * (mood === 'panic' ? 0.65 : 0.85), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ex + 1.6, -3.1, 1.1, 0, Math.PI * 2); ctx.fill();
      }
    });

    if (isBoss) {
      // 精致编辑部方框眼镜
      ctx.strokeStyle = '#12151c'; ctx.lineWidth = 2.2;
      ctx.strokeRect(1.5, -7.5, 10.5, 9.5);
      ctx.strokeRect(12.5, -7.5, 9.5, 9.5);
      ctx.beginPath(); ctx.moveTo(-14, -3); ctx.lineTo(1.5, -3); ctx.stroke();
    }

    // 嘴型
    ctx.strokeStyle = '#12151c'; ctx.lineWidth = 2.2;
    if (mood === 'panic') {
      ctx.fillStyle = '#c43b30'; ctx.beginPath(); ctx.ellipse(11, 11, 4.5, 5.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (mood === 'frown') {
      ctx.beginPath(); ctx.moveTo(6, 12); ctx.quadraticCurveTo(11, 8, 16, 12); ctx.stroke();
    } else if (mood === 'approve' || mood === 'confident') {
      ctx.beginPath(); ctx.arc(11, 8, 5.5, 0.12, Math.PI - 0.12); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(7, 10); ctx.lineTo(15, 10); ctx.stroke();
    }

    // 漫画级动态情绪贴纸：员工慌张蓝色汗滴 / 老板豁然开朗金色灯泡！
    if (mood === 'panic') {
      const dr = (t * 2.4) % 1;
      ctx.fillStyle = '#2980f2';
      ctx.beginPath();
      ctx.moveTo(-8, -14 + dr * 16);
      ctx.quadraticCurveTo(-13, -5 + dr * 16, -8, -3 + dr * 16);
      ctx.quadraticCurveTo(-3, -5 + dr * 16, -8, -14 + dr * 16);
      ctx.fill();
    } else if (mood === 'approve') {
      const pulse = 1 + Math.sin(t * 7) * 0.1;
      ctx.save(); ctx.translate(4, -46); ctx.scale(pulse, pulse);
      ctx.fillStyle = '#ffd233'; ctx.strokeStyle = '#12151c'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#6e7485'; ctx.fillRect(-4, 10, 8, 5);
      ctx.strokeStyle = '#e63b28'; ctx.lineWidth = 2.2;
      for (let a = 0; a < 5; a++) {
        const ang = -Math.PI * 0.85 + a * (Math.PI * 0.425);
        ctx.beginPath(); ctx.moveTo(Math.cos(ang) * 15, Math.sin(ang) * 15); ctx.lineTo(Math.cos(ang) * 21, Math.sin(ang) * 21); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();

    // 5. 前臂 + 手部专属道具（指挥棒 / 金色腕表 / 点赞大拇指！）
    drawTaperedLimb(ctx, shX + 5, shY + 6, armFront.jx, armFront.jy, 9.2, 7.6, topColA, topColB);
    drawTaperedLimb(ctx, armFront.jx, armFront.jy, armFront.ex, armFront.ey, 7.6, 5.8, topColA, topColB);
    if (showWatch) {
      // 老板腕部醒目金表（提醒时间！）
      ctx.fillStyle = '#ffd233'; ctx.strokeStyle = '#12151c'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(armFront.ex - 6, armFront.ey, 5.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = skinHi; ctx.strokeStyle = '#12151c'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(armFront.ex + 1, armFront.ey, 6.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    if (showPointer) {
      // 细长红头伸缩指挥棒直指上方金字塔核心层！
      ctx.strokeStyle = '#12151c'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(armFront.ex + 2, armFront.ey); ctx.lineTo(armFront.ex + 86, armFront.ey - 118); ctx.stroke();
      ctx.fillStyle = '#e63b28'; ctx.beginPath(); ctx.arc(armFront.ex + 86, armFront.ey - 118, 6.0, 0, Math.PI * 2); ctx.fill();
    } else if (showThumbsUp) {
      // 老板干脆利落竖起大拇指！
      ctx.fillStyle = skinHi; ctx.strokeStyle = '#12151c'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.roundRect(armFront.ex - 1, armFront.ey - 15, 6.5, 13, 3); ctx.fill(); ctx.stroke();
    }

    ctx.restore();
  }

  // Vox 标志性斜切荧光笔手绘涂色特效
  function drawVoxHighlighter(ctx, x, y, w, h, p, col = 'rgba(255, 210, 51, 0.78)') {
    if (p <= 0.01) return;
    const cw = w * clamp(p);
    ctx.save();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x + 8, y);
    ctx.lineTo(x + cw + 8, y - 2);
    ctx.lineTo(x + cw - 4, y + h);
    ctx.lineTo(x - 6, y + h + 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 瑞士编辑部硬核弹性盖章特效
  function drawSwissStamp(ctx, x, y, txt, col, stampP, rot = -0.14) {
    if (stampP <= 0.01) return;
    ctx.save();
    const s = lerp(2.2, 1.0, R.easeOut(Math.min(1, stampP * 1.6)));
    ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
    ctx.globalAlpha = clamp(stampP * 2.2);
    ctx.font = '900 36px "Noto Sans SC", sans-serif';
    const tw = ctx.measureText(txt).width;
    const bw = tw + 48, bh = 68;
    ctx.fillStyle = 'rgba(255, 253, 248, 0.94)';
    ctx.strokeStyle = col; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 10); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(-bw / 2 + 6, -bh / 2 + 6, bw - 12, bh - 12, 6); ctx.stroke();
    ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(txt, 0, 2);
    ctx.restore();
  }

  return { drawOfficeChar, drawVoxHighlighter, drawSwissStamp };
})();
