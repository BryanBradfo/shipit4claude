// The whip lash: a chain of points (position based dynamics, Verlet integration).
// What makes it crack rather than flop:
//   - heavy near the handle, light at the tip: the energy piles up at the tip and speeds it up;
//   - stiff against bending near the handle, floppy at the tip;
//   - links never stretch: no rubber band;
//   - several substeps per frame, because the tip moves faster than one frame can follow.

const ROPE = {
  substeps:      4,
  iterations:    14,     // constraint passes per substep (more = less stretch)
  damping:       0.997,  // velocity kept per substep (1 = no loss)
  gravity:       1500,   // px/s²
  invMassHandle: 1,      // heavy near the handle...
  invMassTip:    6,      // ... light at the tip
  stiffHandle:   0.22,   // bending resistance near the handle
  stiffTip:      0.004,  // ... and at the tip
  maxStretch:    1.04,
  trailLength:   7,      // frames of white motion trail behind a fast tip
};

// Moves a and b along (dx, dy)/d to remove `error` px, shared by inverse mass.
function relax(a, b, ia, ib, dx, dy, d, error, k) {
  const w = ia + ib;
  if (!w) return;
  const f = (error / d) * k / w;
  a.x += dx * f * ia; a.y += dy * f * ia;
  b.x -= dx * f * ib; b.y -= dy * f * ib;
}

class Rope {
  constructor(links, linkLength) {
    this.n = links;
    this.len = linkLength;
    this.points = [];
    this.pinned = true;
    this.tipSpeed = 0;
    this.trail = [];
  }

  // Lay the rope straight from (x, y) in direction (dx, dy).
  lay(x, y, dx, dy) {
    this.points = Array.from({ length: this.n }, (_, i) => {
      const px = x + dx * i * this.len, py = y + dy * i * this.len;
      return { x: px, y: py, px, py };
    });
    this.trail = [];
  }

  get tip() { return this.points[this.n - 1]; }

  invMass(i) {
    if (i === 0 && this.pinned) return 0;
    return lerp(ROPE.invMassHandle, ROPE.invMassTip, i / (this.n - 1));
  }

  stiffness(i) { return lerp(ROPE.stiffHandle, ROPE.stiffTip, Math.pow(i / (this.n - 1), 0.6)); }

  // One substep of h seconds. `anchor` pins the first point (null = the rope falls freely).
  step(h, anchor, floorY = Infinity) {
    const pts = this.points, n = this.n, len = this.len;
    this.pinned = !!anchor;
    if (anchor) {   // the pinned point keeps a velocity, so the hand's motion is passed on
      pts[0].px = pts[0].x; pts[0].py = pts[0].y;
      pts[0].x = anchor.x; pts[0].y = anchor.y;
    }
    for (let i = anchor ? 1 : 0; i < n; i++) {
      const p = pts[i], vx = (p.x - p.px) * ROPE.damping, vy = (p.y - p.py) * ROPE.damping;
      p.px = p.x; p.py = p.y;
      p.x += vx; p.y += vy + ROPE.gravity * h * h;
    }
    for (let it = 0; it < ROPE.iterations; it++) {
      for (let i = 1; i < n; i++) {   // link length
        const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-4;
        relax(a, b, this.invMass(i - 1), this.invMass(i), dx, dy, d, d - len, 1);
      }
      for (let i = 2; i < n; i++) {   // bending: a point and its neighbor two links away want 2 links apart
        const a = pts[i - 2], c = pts[i], dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy) || 1e-4;
        if (d < 2 * len) relax(a, c, this.invMass(i - 2), this.invMass(i), dx, dy, d, d - 2 * len, this.stiffness(i));
      }
      for (const p of pts) if (p.y > floorY) p.y = floorY;
    }
    if (anchor) {   // stretch cap, from the handle outward
      const max = len * ROPE.maxStretch;
      for (let i = 1; i < n; i++) {
        const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-4;
        if (d > max) { b.x = a.x + dx / d * max; b.y = a.y + dy / d * max; }
      }
    }
    const q = this.tip;
    this.tipSpeed = Math.hypot(q.x - q.px, q.y - q.py) / h;
  }

  // Once per frame, after the substeps.
  recordTrail() {
    const q = this.tip;
    this.trail.push({ x: q.x, y: q.y, v: this.tipSpeed });
    if (this.trail.length > ROPE.trailLength) this.trail.shift();
  }

  drawTrail() {
    const tr = this.trail;
    ctx.lineCap = 'round';
    for (let i = 1; i < tr.length; i++) {
      const v = Math.min(1, (tr[i].v - 600) / 1500);
      if (v <= 0) continue;
      if (Math.hypot(tr[i].x - tr[i - 1].x, tr[i].y - tr[i - 1].y) > 90) continue;   // a jump, not a streak
      ctx.globalAlpha = v * (i / tr.length) * 0.7;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 + 3 * (i / tr.length);
      ctx.beginPath(); ctx.moveTo(tr[i - 1].x, tr[i - 1].y); ctx.lineTo(tr[i].x, tr[i].y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Tapered lash. `extra` widens it, for the white halo pass.
  draw(color, extra = 0) {
    const pts = this.points;
    ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 1; i < this.n; i++) {
      ctx.lineWidth = 4.5 - (3.7 * i) / this.n + extra;
      ctx.beginPath(); ctx.moveTo(pts[i - 1].x, pts[i - 1].y); ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
    }
  }
}

// Fires when the tip's speed peaks above `threshold` then drops: the tip just turned back,
// which is the moment a real whip cracks. Returns where the peak happened.
// After a crack it stays quiet until the tip calms down: one flick, one crack.
class CrackDetector {
  constructor(threshold, cooldown) {
    this.threshold = threshold;
    this.cooldown = cooldown;
    this.rearm();
  }

  reset() { this.peak = 0; this.at = null; }

  rearm() { this.reset(); this.last = -Infinity; this.armed = true; }   // e.g. a new swing

  feed(speed, x, y, now) {
    if (speed < this.threshold * 0.3) { this.reset(); this.armed = true; return null; }   // calm again
    if (!this.armed) return null;
    if (speed > this.peak) { this.peak = speed; this.at = { x, y }; }
    if (this.peak > this.threshold && speed < this.peak * 0.6 && now - this.last > this.cooldown) {
      const at = this.at;
      this.last = now;
      this.armed = false;
      this.reset();
      return at;
    }
    return null;
  }
}
