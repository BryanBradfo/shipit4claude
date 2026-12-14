// Personalization: settings from the tray menu, hats, and December snow.

let settings = { hat: 'auto', target: true, reactions: true };
window.shipit.onSettings(s => { settings = { ...settings, ...s }; });

const isDecember = () => new Date().getMonth() === 11;
function currentHat() {
  if (settings.hat === 'auto') return isDecember() ? 'santa' : 'none';
  return settings.hat;
}

// Hats sit on a head of radius 12 centered at (x, y); f = facing (1 right, -1 left).
function drawHat(x, y, f) {
  const hat = currentHat();
  if (hat === 'none') return;
  ctx.save();
  ctx.lineJoin = 'round';
  const shape = (fill, build) => {   // white outline for contrast, then fill
    ctx.beginPath(); build();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5; ctx.stroke();
  };
  if (hat === 'santa') {
    shape('#dc2626', () => {   // floppy cone hanging behind
      ctx.moveTo(x - 13, y - 8); ctx.quadraticCurveTo(x - f * 2, y - 34, x - f * 20, y - 20); ctx.lineTo(x + 13, y - 8);
    });
    shape('#fff', () => ctx.ellipse(x, y - 8, 14, 4, 0, 0, 7));
    shape('#fff', () => ctx.arc(x - f * 21, y - 19, 4, 0, 7));
  } else if (hat === 'cowboy') {
    shape('#92400e', () => ctx.ellipse(x, y - 9, 22, 4.5, 0, 0, 7));   // brim
    shape('#92400e', () => {
      ctx.moveTo(x - 10, y - 10); ctx.quadraticCurveTo(x - 11, y - 26, x - 3, y - 22);
      ctx.quadraticCurveTo(x, y - 26, x + 3, y - 22); ctx.quadraticCurveTo(x + 11, y - 26, x + 10, y - 10); ctx.closePath();
    });
    ctx.fillStyle = '#451a03'; ctx.fillRect(x - 10, y - 14, 20, 3);    // band
  } else if (hat === 'explorer') {
    shape('#a16207', () => ctx.ellipse(x, y - 9, 18, 4, 0, 0, 7));
    shape('#a16207', () => { ctx.moveTo(x - 10, y - 10); ctx.lineTo(x - 8, y - 23); ctx.lineTo(x + 8, y - 23); ctx.lineTo(x + 10, y - 10); ctx.closePath(); });
    ctx.fillStyle = '#3f2a0b'; ctx.fillRect(x - 10, y - 14, 20, 3);
  } else if (hat === 'party') {
    shape('#a855f7', () => { ctx.moveTo(x - 10, y - 9); ctx.lineTo(x + f * 4, y - 36); ctx.lineTo(x + 10, y - 9); ctx.closePath(); });
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.5;
    for (const k of [0.35, 0.65]) {
      ctx.beginPath(); ctx.moveTo(x - 10 + k * (14 + f * 4), y - 9 - k * 27); ctx.lineTo(x + 10 - k * (6 - f * 4), y - 9 - k * 27); ctx.stroke();
    }
    shape('#facc15', () => ctx.arc(x + f * 4, y - 37, 3.5, 0, 7));
  } else if (hat === 'crown') {
    shape('#facc15', () => {
      ctx.moveTo(x - 11, y - 9); ctx.lineTo(x - 12, y - 24); ctx.lineTo(x - 6, y - 16); ctx.lineTo(x, y - 27);
      ctx.lineTo(x + 6, y - 16); ctx.lineTo(x + 12, y - 24); ctx.lineTo(x + 11, y - 9); ctx.closePath();
    });
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(x, y - 13, 2.2, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// Light snow while the Santa hat is on.
const flakes = [];
function updateSnow(dt) {
  const on = currentHat() === 'santa' && army.length > 0;
  if (on && flakes.length < 140) {
    flakes.push({ x: Math.random() * W, y: -10, v: 30 + Math.random() * 50, r: 1.5 + Math.random() * 2.5, p: Math.random() * 6 });
  }
  for (let i = flakes.length - 1; i >= 0; i--) {
    const s = flakes[i];
    s.y += s.v * dt; s.p += dt; s.x += Math.sin(s.p) * 12 * dt;
    if (s.y > H + 10 || !on) flakes.splice(i, 1);
  }
}
function drawSnow() {
  ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(100,116,139,0.6)'; ctx.lineWidth = 1;
  for (const s of flakes) { ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); ctx.stroke(); }
}
