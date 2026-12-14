// Shared stage: canvas, mouse, math helpers, short-lived effects, screen shake,
// flash, and every sound (all synthesized, no audio files).

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
let W = 0, H = 0;
function resize() { W = canvas.width = innerWidth; H = canvas.height = innerHeight; }
addEventListener('resize', resize);
resize();

const mouse = { x: 0, y: 0 };
let clock = 0;   // seconds since the page loaded, advanced by the frame loop
addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = k => k * k * (3 - 2 * k);
const pick = list => list[Math.floor(Math.random() * list.length)];

// ── Effects: anything short-lived. update(dt) returns false when it is over. ──
const fx = { list: [], shake: 0, flash: 0 };
const addEffect = e => fx.list.push(e);

function sparks(x, y, count, color, speed, life, gravity = 0, size = 3) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.7);
    const p = { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: life * (0.5 + Math.random() * 0.5) };
    addEffect({
      update(dt) {
        p.t += dt; p.vy += gravity * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.98; p.vy *= 0.98;
        return p.t < p.life;
      },
      draw() {
        ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(p.x, p.y, size, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
      },
    });
  }
}

// Returns the effect: set `.done = true` on it to remove it early.
function popText(x, y, word, color = '#111', size = 28, life = 0.8) {
  let t = 0;
  const effect = {
    done: false,
    update(dt) { t += dt; return !effect.done && t < life; },
    draw() {
      ctx.globalAlpha = 1 - t / life;
      ctx.font = `900 ${size + t * 30}px system-ui`; ctx.textAlign = 'center';
      ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.strokeText(word, x, y - t * 40);
      ctx.fillStyle = color; ctx.fillText(word, x, y - t * 40);
      ctx.globalAlpha = 1;
    },
  };
  addEffect(effect);
  return effect;
}

// Calm text that drifts up and fades (Zzz, *yawn*, speech).
function floatText(x, y, word, color = '#111', size = 18, life = 1.6) {
  let t = 0;
  addEffect({
    update(dt) { t += dt; return t < life; },
    draw() {
      ctx.globalAlpha = Math.min(1, 3 * (1 - t / life));
      ctx.font = `800 ${size}px system-ui`; ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.strokeText(word, x + Math.sin(t * 3) * 6, y - t * 30);
      ctx.fillStyle = color; ctx.fillText(word, x + Math.sin(t * 3) * 6, y - t * 30);
      ctx.globalAlpha = 1;
    },
  });
}

const CONFETTI = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899'];
function confetti(x, y, count = 80) {
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = 350 + Math.random() * 450;
    const p = { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 1.6 + Math.random(),
                spin: Math.random() * 6, color: pick(CONFETTI) };
    addEffect({
      update(dt) { p.t += dt; p.vy += 700 * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.spin += dt * 10; return p.t < p.life; },
      draw() {
        ctx.globalAlpha = Math.min(1, 2 * (1 - p.t / p.life)); ctx.fillStyle = p.color;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.spin); ctx.fillRect(-4, -2.5, 8, 5); ctx.restore();
        ctx.globalAlpha = 1;
      },
    });
  }
}

function shockRing(x, y, radius) {   // the supersonic "bang" of the tip
  let t = 0;
  addEffect({
    update(dt) { t += dt; return t < 0.25; },
    draw() {
      const k = t / 0.25;
      ctx.globalAlpha = 1 - k; ctx.lineWidth = 3; ctx.strokeStyle = '#fff';
      ctx.beginPath(); ctx.arc(x, y, 8 + k * radius, 0, 7); ctx.stroke();
      ctx.globalAlpha = 1;
    },
  });
}

// Words that pop at the tip of the whip.
const WORDS = ['CRACK!', 'FASTER!', 'GO CLAUDE!', 'GREEN TESTS!', 'SHIP IT!', 'NO MORE TODOs!', 'WORK!'];

// Cracks less than COMBO_WINDOW seconds apart chain into a combo.
const COMBO_WINDOW = 1.0;
const COMBO_TIERS = [   // [from, label, color, font size]
  [20, 'GODLIKE', '#a855f7', 56],
  [10, 'ULTRA SHIP', '#ef4444', 48],
  [5,  'MEGA COMBO', '#f97316', 40],
  [3,  'COMBO', '#eab308', 34],
];
const combo = { n: 0, last: -Infinity, label: null };

// One whip crack: sound, shake, sparks, a shock ring, and a word or a combo.
function crack(x, y, strong = true) {
  combo.n = clock - combo.last < COMBO_WINDOW ? combo.n + 1 : 1;
  combo.last = clock;
  crackSound(strong);
  fx.shake = Math.max(fx.shake, (strong ? 9 : 4) + Math.min(combo.n, 20) * 0.8);
  sparks(x, y, (strong ? 26 : 12) + Math.min(combo.n, 20) * 2, '#ffb300', strong ? 650 : 400, 0.35);
  shockRing(x, y, (strong ? 70 : 40) + Math.min(combo.n, 20) * 5);
  const tier = COMBO_TIERS.find(([from]) => combo.n >= from);
  if (tier) {   // one combo label at a time: an army volley updates it instead of stacking
    if (combo.label) combo.label.done = true;
    combo.label = popText(x, y - 60, `x${combo.n} ${tier[1]}!`, tier[2], tier[3], 1.0);
  }
  else popText(x, y - 10, pick(WORDS));
  wheelHit(x, y);   // the hamster robot, if the lash landed near it
}

// ── Sounds (Web Audio, synthesized on the fly) ───────────────────────────────
let audioCtx = null;
const audio = () => (audioCtx ??= new AudioContext());

let noiseCache = null;
function noiseBuffer() {
  if (noiseCache) return noiseCache;
  const a = audio(), buf = a.createBuffer(1, a.sampleRate * 4, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return (noiseCache = buf);
}
function noiseSource(start, offset, duration) {
  const src = audio().createBufferSource();
  src.buffer = noiseBuffer();
  src.start(start, offset, duration);
  return src;
}
// Gain node shaped as: silence -> peak in `attack` s -> near silence after `decay` s.
function envelope(start, peak, attack, decay) {
  const g = audio().createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);
  return g;
}

// A whip crack is a tiny sonic boom: an extremely short broadband snap,
// a little "thwack" body, and a short echo. Randomized so no two sound alike.
function crackSound(strong = true) {
  const a = audio(), t = a.currentTime, out = a.createGain();
  out.gain.value = strong ? 0.9 : 0.5;
  out.connect(a.destination);

  const snap = a.createBiquadFilter();
  snap.type = 'highpass'; snap.frequency.value = 1400 + Math.random() * 900;
  noiseSource(t, Math.random() * 3, 0.12).connect(snap).connect(envelope(t, 1, 0.002, 0.08)).connect(out);

  const body = a.createOscillator();
  body.type = 'triangle';
  body.frequency.setValueAtTime(380 + Math.random() * 120, t);
  body.frequency.exponentialRampToValueAtTime(80, t + 0.06);
  body.connect(envelope(t, 0.45, 0.002, 0.07)).connect(out);
  body.start(t); body.stop(t + 0.1);

  const echo = a.createBiquadFilter();
  echo.type = 'bandpass'; echo.frequency.value = 2500; echo.Q.value = 0.7;
  const te = t + 0.035;
  noiseSource(te, Math.random() * 3, 0.3).connect(echo).connect(envelope(te, 0.18, 0.004, 0.22)).connect(out);
}

function whistleSound(duration) {
  const a = audio(), t = a.currentTime, o = a.createOscillator(), g = a.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(1400, t); o.frequency.exponentialRampToValueAtTime(300, t + duration);
  g.gain.setValueAtTime(0.08, t); g.gain.linearRampToValueAtTime(0, t + duration);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + duration);
}

function boomSound() {
  const a = audio(), t = a.currentTime;
  const low = a.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.setValueAtTime(900, t); low.frequency.exponentialRampToValueAtTime(60, t + 3.5);
  const g = a.createGain();
  g.gain.setValueAtTime(2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 4);
  noiseSource(t, 0, 4).connect(low).connect(g).connect(a.destination);

  const o = a.createOscillator(), g2 = a.createGain();
  o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(25, t + 2);
  g2.gain.setValueAtTime(0.9, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 2.5);
  o.connect(g2).connect(a.destination); o.start(t); o.stop(t + 2.5);
}
