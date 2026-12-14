// Real screens, in window coordinates. With several displays the window covers their
// bounding box, which can include corners that no screen shows ("dead zones").

let displays = [];
window.shipit.onDisplays(d => { displays = d; });

const inside = (r, x, y) => x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height;

// The display under (x, y), else the nearest one; the whole window until we know.
function displayAt(x, y) {
  if (!displays.length) return { x: 0, y: 0, width: W, height: H };
  const dist = r => Math.hypot(x - clamp(x, r.x, r.x + r.width), y - clamp(y, r.y, r.y + r.height));
  return displays.find(r => inside(r, x, y)) || displays.reduce((a, b) => (dist(a) <= dist(b) ? a : b));
}
