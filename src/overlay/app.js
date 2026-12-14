// Wires the effects to the main process, the mouse and the frame loop.

let effect = null;   // 'guy' | 'nuke'

function hideWindow() {
  effect = null;
  army.length = 0;
  fx.list.length = 0;
  window.shipit.hide();
}

window.shipit.onSpawn(next => {
  effect = next;
  document.body.className = next;
  audio().resume();
  if (!mouse.x && !mouse.y) { mouse.x = W / 2; mouse.y = H / 2; }   // cursor not seen yet
  army.length = 0;
  if (next === 'guy') spawnGuy();
});

window.shipit.onAddGuy(() => { if (effect === 'guy') addGuy(); });

// Put away: the guys walk off, the nuke mode just closes.
function putAway() {
  if (effect === 'guy' && army.length) return sendGuysAway();
  hideWindow();
}
window.shipit.onPutAway(putAway);

addEventListener('mousedown', e => {
  if (e.button !== 0) return;
  audio().resume();
  if (effect === 'guy') strikeAll();
  if (effect === 'nuke') dropBomb(e.clientX, e.clientY);
});
addEventListener('contextmenu', e => { e.preventDefault(); putAway(); });

let last = performance.now();
function frame(t) {
  const dt = Math.min(1 / 30, (t - last) / 1000);
  last = t;

  if (dt > 0) {
    clock += dt;
    if (effect === 'guy') {
      updateClaude();
      if (!updateGuys(dt)) hideWindow();
      updateWheel(dt);
    }
    updateSnow(dt);
    for (let i = fx.list.length - 1; i >= 0; i--) if (!fx.list[i].update(dt)) fx.list.splice(i, 1);
  }

  ctx.clearRect(0, 0, W, H);
  // A nearly invisible fill, so the window still receives mouse events everywhere.
  ctx.fillStyle = 'rgba(0,0,0,0.01)';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  if (fx.shake > 0.3) ctx.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake);
  fx.shake *= 0.9;
  drawSnow();
  drawWheel();
  drawGuys();
  for (const e of fx.list) e.draw();
  ctx.restore();

  if (fx.flash > 0.01) {   // capped at 60% so it never blinds on a real screen
    ctx.fillStyle = `rgba(255,255,255,${Math.min(fx.flash, 0.6)})`;
    ctx.fillRect(0, 0, W, H);
    fx.flash *= 0.93;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
