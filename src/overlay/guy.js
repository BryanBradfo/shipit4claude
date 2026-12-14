// Effect "guy": stickmen walk to your cursor, from any screen, and crack their whips on click.
// Several of them make an army: they line up on both sides of the cursor and strike in turn.
// Each one has moods: bored when you stop clicking, impatient when Claude goes quiet,
// a coffee break after many cracks, and reactions to Claude Code events (see claude.js).

const GUY = {
  links: 26, linkLength: 11,
  reach:        190,   // px between the first guy and the cursor
  spacing:      110,   // extra px for each further pair of guys
  maxArmy:      5,
  feetBelow:    70,    // feet this far below the cursor: the shoulder is level with it
  armLength:    38,
  handleLength: 30,    // rigid handle in line with the forearm (leverage)
  windup: 0.14, strike: 0.085, recover: 0.35,         // swing timing (s)
  restAngle: 0.9, cockedAngle: -2.7, endAngle: 0.8,   // radians, 0 = straight ahead, + = down
  crackSpeed: 1500,
  turnDelay:    0.09,  // s between two guys of the army striking
  bored: 8, sitDown: 20, fallAsleep: 40,              // s without a click
  cracksPerCoffee: 40, coffeeBreak: 4,
};

const army = [];
let lastClick = 0;   // clock time of the last left click

function feetTarget() {
  const d = displayAt(mouse.x, mouse.y);
  return clamp(mouse.y + GUY.feetBelow, d.y + 110, d.y + d.height - 10);
}

class Guy {
  constructor(index) {
    this.index = index;
    this.rope = new Rope(GUY.links, GUY.linkLength);
    this.detector = new CrackDetector(GUY.crackSpeed, 0);
    this.x = 0; this.y = 0; this.facing = 1; this.stride = 0;
    this.swing = null; this.queued = -1;   // queued: clock time of a strike waiting for its turn
    this.leaving = 0; this.exitX = 0;
    this.hand = { x: 0, y: 0 }; this.handleEnd = { x: 0, y: 0 };
    this.mood = 'normal'; this.event = null; this.cracks = 0; this.t = 0; this.nextZ = 0;
  }

  // Walks in from the nearest edge of the screen the cursor is on.
  enter() {
    const d = displayAt(mouse.x, mouse.y);
    const fromLeft = this.index === 0 ? mouse.x < d.x + d.width / 2 : this.side() < 0;
    this.facing = fromLeft ? 1 : -1;
    this.x = fromLeft ? d.x - 40 - this.index * 30 : d.x + d.width + 40 + this.index * 30;
    this.y = feetTarget();
    const sh = this.shoulder();
    this.rope.lay(sh.x, this.y - 10, -this.facing, 0);
  }

  // Which side of the cursor this guy stands on: the leader picks, the others alternate.
  side() {
    if (this.index === 0) return this.x <= mouse.x ? -1 : 1;
    const leader = army[0] ? (army[0].x <= mouse.x ? -1 : 1) : -1;
    return this.index % 2 ? -leader : leader;
  }

  shoulder() {
    const sitting = this.isSitting();
    return { x: this.x, y: this.y - (sitting ? 52 : 72) + this.bob() };
  }

  isSitting() { return this.mood === 'sit' || this.mood === 'sleep' || this.mood === 'coffee'; }
  bob() { return this.mood === 'cheer' ? -Math.abs(Math.sin(this.t * 12)) * 14 : 0; }

  // Short reaction that overrides the mood for `seconds` (cheer, panic, point, coffee).
  react(mood, seconds) { this.event = { mood, until: clock + seconds }; }

  strike(delay = 0) {
    if (this.leaving || this.swing || this.queued >= 0 || this.mood === 'coffee') return;
    this.queued = clock + delay;
  }

  leave() {   // walks off through the nearest edge of HIS screen
    if (this.leaving) return;
    const d = displayAt(this.x, this.y - 50);
    this.leaving = this.x < d.x + d.width / 2 ? -1 : 1;
    this.exitX = this.leaving === 1 ? d.x + d.width + 60 : d.x - 60;
    this.swing = null; this.queued = -1; this.event = null;
  }

  pickMood() {
    if (this.event && clock < this.event.until) return this.event.mood;
    this.event = null;
    if (this.swing || this.leaving) return 'normal';
    const alternate = Math.floor(clock / 3) % 2 ? 'tap' : 'watch';
    if (claudeIsQuiet()) return alternate;   // Claude has been silent too long
    if (claudeIsBusy()) return 'normal';     // Claude is working: watch closely, no napping
    const idle = clock - lastClick;
    if (idle > GUY.fallAsleep) return 'sleep';
    if (idle > GUY.sitDown) return 'sit';
    if (idle > GUY.bored) return alternate;
    return 'normal';
  }

  updateMood() {
    const before = this.mood;
    this.mood = this.pickMood();
    const head = { x: this.x, y: this.y - (this.isSitting() ? 72 : 92) };
    if (this.mood === 'sit' && before !== 'sit' && before !== 'sleep') floatText(head.x, head.y - 24, '*yawn*', '#555');
    if (this.mood === 'sleep' && clock > this.nextZ) {
      floatText(head.x + this.facing * 14, head.y - 18, pick(['z', 'Z', 'Zz']), '#4b5563', 16 + Math.random() * 8, 2);
      this.nextZ = clock + 0.9;
    }
    if (this.mood === 'panic' && before !== 'panic') popText(head.x, head.y - 30, pick(['AAAH!', 'IT BROKE!', 'NOOO!']), '#dc2626', 26);
    if (this.mood === 'point' && before !== 'point') floatText(head.x, head.y - 30, 'YOUR TURN!', '#2563eb', 20, 3);
    if (this.mood === 'coffee' && before !== 'coffee') floatText(head.x, head.y - 30, 'coffee break ☕', '#78350f', 18, 2.5);
  }

  // Arm angle. Slow windup, then a strike that ACCELERATES to the very end and stops dead:
  // the sudden stop of the hand is what sends the wave down the lash.
  armAngle(dt) {
    const s = this.swing;
    if (!s) {
      if (this.mood === 'panic') return -2.2 + Math.sin(this.t * 25) * 0.25;   // whip waved in the air
      if (this.isSitting()) return 1.4;
      return GUY.restAngle;
    }
    s.t += dt;
    if (s.t < GUY.windup) return lerp(GUY.restAngle, GUY.cockedAngle, smooth(s.t / GUY.windup));
    if (s.t < GUY.windup + GUY.strike) {
      const k = (s.t - GUY.windup) / GUY.strike;
      return lerp(GUY.cockedAngle, GUY.endAngle, k * k * k);
    }
    const k = Math.min(1, (s.t - GUY.windup - GUY.strike) / GUY.recover);
    if (k >= 1) this.swing = null;
    return lerp(GUY.endAngle, GUY.restAngle, smooth(k));
  }

  walk(dt) {
    // Stand at this guy's slot beside the cursor; a slot off the cursor's screen
    // (edge, dead zone) flips to the other side.
    const d = displayAt(mouse.x, mouse.y);
    const dist = GUY.reach + Math.floor(this.index / 2) * GUY.spacing;
    let spot = mouse.x + this.side() * dist;
    if (!inside(d, spot, mouse.y)) spot = mouse.x - this.side() * dist;
    const target = this.leaving ? this.exitX : clamp(spot, d.x + 30, d.x + d.width - 30);

    if (this.leaving) this.facing = this.leaving;
    else if (Math.abs(mouse.x - this.x) > 20) this.facing = mouse.x >= this.x ? 1 : -1;

    const dx = target - this.x;
    if (Math.abs(dx) > 4) {
      const speed = this.leaving ? 700 : 260 + Math.abs(dx) * 0.6;   // runs when far
      this.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * dt);
      this.stride += dt * 12;
    }
    const dy = feetTarget() - this.y;
    if (!this.leaving && Math.abs(dy) > 2) {   // glides to the cursor's height
      this.y += dy * Math.min(1, 6 * dt);
      if (Math.abs(dx) <= 4) this.stride += dt * 8;
    }
  }

  // Returns false once he has walked off screen.
  update(dt) {
    this.t += dt;
    this.updateMood();
    if (this.queued >= 0 && clock >= this.queued) {
      this.queued = -1;
      this.swing = { t: 0, cracked: false };
      this.detector.rearm();
    }
    if (!this.swing && !this.isSitting()) this.walk(dt);
    if (this.leaving && Math.abs(this.x - this.exitX) < 5) return false;

    const S = ROPE.substeps, h = dt / S, s = this.swing, q = this.rope.tip;
    for (let n = 0; n < S; n++) {
      const sh = this.shoulder(), a = this.armAngle(h);
      const ang = this.facing === 1 ? a : Math.PI - a;
      const cx = Math.cos(ang), cy = Math.sin(ang);
      this.hand = { x: sh.x + cx * GUY.armLength, y: sh.y + cy * GUY.armLength };
      this.handleEnd = { x: this.hand.x + cx * GUY.handleLength, y: this.hand.y + cy * GUY.handleLength };
      this.rope.step(h, this.handleEnd, this.y);

      // Only once the lash has unrolled in front of him: yanking it off the floor
      // behind him is fast too, but that is not where a whip cracks.
      const inFront = (q.x - this.x) * this.facing > 60;
      if (s && !s.cracked && this.swing === s && s.t > GUY.windup) {
        const at = inFront ? this.detector.feed(this.rope.tipSpeed, q.x, q.y, s.t) : null;
        let where = null;
        if (at) where = at;
        else if (s.t > GUY.windup + GUY.strike + 0.15) where = { x: q.x, y: q.y, weak: true };   // safety net
        if (where) {
          s.cracked = true;
          crack(where.x, where.y, !where.weak);
          this.afterCrack();
        }
      }
    }
    this.rope.recordTrail();
    return true;
  }

  afterCrack() {
    this.cracks++;
    if (combo.n >= 5) {   // sweating
      const hx = this.x, hy = this.y - 92;
      for (let i = 0; i < 2; i++) sparks(hx + (Math.random() - 0.5) * 16, hy - 6, 1, '#38bdf8', 120, 0.6, 600, 2.5);
    }
    if (this.cracks % GUY.cracksPerCoffee === 0) this.react('coffee', GUY.coffeeBreak);
  }

  // Where every body part goes for the current mood.
  pose() {
    const f = this.facing, bob = this.bob(), feet = this.y + bob, sh = this.shoulder();
    const sitting = this.isSitting();
    const hip = { x: this.x, y: feet - (sitting ? 18 : 38) };
    const head = { x: this.x, y: sh.y - 20 };
    let legs, freeHand;
    if (sitting) {   // knees forward
      legs = [[hip, { x: hip.x + f * 16, y: hip.y }, { x: hip.x + f * 18, y: feet }],
              [hip, { x: hip.x + f * 12, y: hip.y + 2 }, { x: hip.x + f * 12, y: feet }]];
    } else if (this.mood === 'tap') {   // one foot tapping
      const lift = Math.max(0, Math.sin(this.t * 14)) * 7;
      legs = [[hip, { x: hip.x - f * 10, y: feet }], [hip, { x: hip.x + f * 12, y: feet - lift }]];
    } else {
      const step = Math.sin(this.stride) * 12;
      legs = [[hip, { x: hip.x + step, y: feet }], [hip, { x: hip.x - step, y: feet }]];
    }
    switch (this.mood) {
      case 'watch':  freeHand = { x: sh.x + f * 12, y: sh.y + 6 }; break;    // looks at his watch
      case 'panic':  freeHand = { x: sh.x - f * 8, y: sh.y - 34 }; break;
      case 'cheer':  freeHand = { x: sh.x - f * 10, y: sh.y - 36 }; break;
      case 'point':  freeHand = { x: sh.x + f * 40, y: sh.y - 14 }; break;
      case 'coffee': freeHand = { x: sh.x + f * 9, y: sh.y - 4 }; break;
      case 'sit': case 'sleep': freeHand = { x: hip.x + f * 14, y: hip.y + 1 }; break;   // hand on knee
      default:       freeHand = { x: sh.x - f * 18, y: sh.y + 30 };
    }
    return { f, feet, sh, hip, head, legs, freeHand };
  }

  draw() {
    const p = this.pose();
    this.rope.drawTrail();
    // Two passes: thick white halo, then black, so he reads on any background.
    for (const [color, extra, lash, handle] of [['#fff', 5, '#fff', '#fff'], ['#111', 0, '#5b3a1e', '#3b2412']]) {
      const line = (...pts) => {
        ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
        for (const q of pts.slice(1)) ctx.lineTo(q.x, q.y);
        ctx.stroke();
      };
      ctx.strokeStyle = color; ctx.lineWidth = 4 + extra; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.arc(p.head.x, p.head.y, 12, 0, 7); ctx.stroke();   // head
      line({ x: p.sh.x, y: p.sh.y - 8 }, p.hip);                              // body
      for (const leg of p.legs) line(...leg);
      line(p.sh, p.freeHand);                                                 // free arm
      line(p.sh, this.hand);                                                  // whip arm
      ctx.strokeStyle = handle; ctx.lineWidth = 7 + extra;
      line(this.hand, this.handleEnd);                                        // handle
      this.rope.draw(lash, extra);
    }
    this.drawProps(p);
    drawHat(p.head.x, p.head.y, p.f);
  }

  drawProps(p) {
    if (this.mood === 'watch') {   // wristwatch
      ctx.fillStyle = '#facc15'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.freeHand.x, p.freeHand.y, 4, 0, 7); ctx.fill(); ctx.stroke();
    }
    if (this.mood === 'coffee') {   // mug with steam
      const c = p.freeHand;
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
      ctx.fillRect(c.x - 5, c.y - 4, 10, 11); ctx.strokeRect(c.x - 5, c.y - 4, 10, 11);
      ctx.strokeStyle = 'rgba(120,120,120,0.8)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        for (let k = 0; k <= 8; k++) ctx.lineTo(c.x - 2 + i * 4 + Math.sin(this.t * 4 + k + i) * 2, c.y - 6 - k * 2);
        ctx.stroke();
      }
    }
  }
}

// ── The army ─────────────────────────────────────────────────────────────────
function spawnGuy() {
  army.length = 0;
  lastClick = clock;
  addGuy();
}

function addGuy() {
  if (army.length >= GUY.maxArmy) { if (army[0]) floatText(army[0].x, army[0].y - 130, 'army is full!', '#111'); return; }
  const g = new Guy(army.length);
  army.push(g);
  g.enter();
}

// Everybody strikes, one after the other.
function strikeAll() {
  lastClick = clock;
  army.filter(g => !g.leaving).forEach((g, i) => g.strike(i * GUY.turnDelay));
}

function reactAll(mood, seconds) { for (const g of army) if (!g.leaving) g.react(mood, seconds); }

function sendGuysAway() { for (const g of army) g.leave(); }

// Returns false once every guy has walked off.
function updateGuys(dt) {
  for (let i = army.length - 1; i >= 0; i--) if (!army[i].update(dt)) army.splice(i, 1);
  return army.length > 0;
}

function drawGuys() { for (const g of army) g.draw(); }
