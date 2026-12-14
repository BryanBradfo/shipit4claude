// Effect "nuke": each left click drops a bomb right there.

function dropBomb(x, y) {
  const bomb = { x, y: -60, vy: 0, target: y };
  whistleSound(1.0);
  addEffect({
    update(dt) {
      bomb.vy += 700 * dt;
      bomb.y += bomb.vy * dt;
      if (bomb.y >= bomb.target) { explode(bomb.x, bomb.target); return false; }
      return true;
    },
    draw() {
      ctx.save(); ctx.translate(bomb.x, bomb.y);
      ctx.fillStyle = '#2f3b2f';
      ctx.beginPath(); ctx.ellipse(0, 0, 11, 26, 0, 0, 7); ctx.fill();
      ctx.fillRect(-12, -34, 24, 6);                                     // fins
      ctx.fillStyle = '#e8c400'; ctx.beginPath(); ctx.arc(0, 4, 5, 0, 7); ctx.fill();
      ctx.restore();
    },
  });
}

function explode(x, y) {
  boomSound();
  fx.flash = 1;
  fx.shake = 28;
  sparks(x, y, 120, '#ff7a00', 700, 1.2, 200, 5);
  sparks(x, y, 60, '#ffe066', 400, 0.8, 0, 4);
  let t = 0;
  addEffect({
    update(dt) { t += dt; return t < 6; },
    draw() {
      const k = Math.min(1, t / 2.5), fade = t < 4 ? 1 : 1 - (t - 4) / 2;
      if (t < 1.5) {   // shock wave
        ctx.globalAlpha = 1 - t / 1.5; ctx.strokeStyle = '#fff6d0'; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.ellipse(x, y, t * 700, t * 160, 0, 0, 7); ctx.stroke();
      }
      ctx.globalAlpha = fade;
      const top = y - 260 * k, width = 26 + 10 * k;   // mushroom stem
      const g = ctx.createLinearGradient(0, top, 0, y);
      g.addColorStop(0, '#c2410c'); g.addColorStop(1, '#78716c');
      ctx.fillStyle = g; ctx.fillRect(x - width / 2, top, width, y - top);
      for (let i = 0; i < 9; i++) {                    // cap: a growing cluster of puffs
        const a = (i / 9) * Math.PI * 2 + t * 0.4, R = 60 + 50 * k;
        ctx.fillStyle = i % 2 ? '#ea580c' : '#f59e0b';
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * R * 0.9, top + Math.sin(a) * R * 0.45, 40 * k + 8, 0, 7); ctx.fill();
      }
      ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(x, top, 45 * k + 6, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    },
  });
}
