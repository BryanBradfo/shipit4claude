// The demo script: what happens when, where the cursor goes, and where the camera looks.
// demoStep(i) advances one frame and returns what compose.py needs (camera, badges, captions).

const FPS = 30;
const DURATION = 15;
const T0 = performance.now() + 50;

const smoothstep = k => k * k * (3 - 2 * k);
const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

// Interpolates [t, ...values] keyframes with an ease in/out.
function track(keys, t) {
  if (t <= keys[0][0]) return keys[0].slice(1);
  for (let i = 1; i < keys.length; i++) {
    const [ta, ...a] = keys[i - 1], [tb, ...b] = keys[i];
    if (t <= tb) { const k = ease((t - ta) / (tb - ta)); return a.map((v, j) => v + (b[j] - v) * k); }
  }
  return keys[keys.length - 1].slice(1);
}

const MOUSE = [[0, 980, 640], [0.7, 700, 500], [2.4, 690, 480], [5.0, 700, 490], [6.4, 680, 480], [9.0, 690, 480], [12.0, 670, 470], [15, 670, 470]];
const ZOOM = [[0, 1], [1.4, 1], [2.3, 1.6], [5.0, 1.6], [5.7, 1.15], [8.9, 1.15], [9.4, 1.3], [12.2, 1.3], [12.9, 1], [15, 1]];
// While Claude reacts, frame the terminal text and the guys together.
const FOCUS = [[9.1, 12.4, { x: 640, y: 430 }]];

const BADGES = [[0.25, 1.4, ['Ctrl', 'Alt', 'F']], [5.05, 5.45, ['Ctrl', 'Alt', 'A']], [5.5, 6.1, ['Ctrl', 'Alt', 'A']]];
const CAPTIONS = [
  [0.25, 2.3, 'Summon the whip guy'],
  [2.5, 5.0, 'Click to crack · chain combos'],
  [5.1, 9.1, 'Build an army, overheat the robot'],
  [9.3, 11.2, 'It reacts to Claude Code: a test fails...'],
  [11.3, 12.9, '...and Claude ships'],
];

// ── Fake terminal ────────────────────────────────────────────────────────────
const term = document.getElementById('lines');
const PROMPT = 'make the flaky tests pass';
const HEAD = '<span class="dim">$</span> claude\n<span class="dim">What should we build today?</span>\n\n';
let log = [], typed = '', caret = true;
function renderTerm(t) {
  caret = Math.floor(t * 2) % 2 === 0;
  const input = log.length ? '' : `<span class="accent">›</span> ${typed}${caret ? '█' : ' '}`;
  term.innerHTML = HEAD + (log.length ? `<span class="accent">›</span> ${PROMPT}\n` + log.join('\n') : input);
}
const say = html => () => log.push(html);

// ── Actions ──────────────────────────────────────────────────────────────────
const clickTimes = [2.6, 3.2, 3.8, 4.4, 5.0, 6.9, 7.5, 8.1, 8.7];
const ACTIONS = [
  [0, () => {
    demoBridge.displays([{ x: 0, y: 0, width: 1440, height: 900 }]);
    demoBridge.settings({ hat: 'cowboy', target: true, reactions: true });
    WHEEL.meltAt = 1.5;
  }],
  [0.5, () => demoBridge.spawn('guy')],
  [2.3, () => demoBridge.claude({ event: 'UserPromptSubmit' })],
  [2.35, say('<span class="ok">●</span> On it. Reading src/auth.test.ts')],
  [5.2, () => demoBridge.addGuy()],
  [5.6, () => demoBridge.addGuy()],
  [9.2, say('<span class="ok">●</span> Running npm test')],
  [9.6, say('  <span class="bad">✗ 3 tests failing</span>')],
  [9.6, () => demoBridge.claude({ event: 'PostToolUseFailure', interrupted: false })],
  [10.6, say('<span class="ok">●</span> Editing src/auth.ts')],
  [10.6, () => demoBridge.claude({ event: 'PreToolUse' })],
  [11.0, say('<span class="ok">●</span> Running npm test')],
  [11.3, say('  <span class="ok">✓ 42 tests passed</span>')],
  [11.5, say('<span class="ok">●</span> Done. Shipped.')],
  [11.5, () => demoBridge.claude({ event: 'Stop' })],
  ...clickTimes.map(t => [t, 'click']),
].sort((a, b) => a[0] - b[0]);

// ── Cursor and click ripples (drawn on their own canvas) ─────────────────────
const cur = document.getElementById('cursor').getContext('2d');
const ripples = [];
function drawCursor(x, y, t) {
  cur.clearRect(0, 0, 1440, 900);
  for (const r of ripples) {
    const k = (t - r.t) / 0.4;
    if (k < 0 || k > 1) continue;
    cur.globalAlpha = 1 - k; cur.strokeStyle = '#60a5fa'; cur.lineWidth = 3;
    cur.beginPath(); cur.arc(r.x, r.y, 6 + 26 * smoothstep(k), 0, 7); cur.stroke();
  }
  cur.globalAlpha = 1;
  cur.save(); cur.translate(x, y); cur.scale(1.5, 1.5);   // a big arrow, like screen recorders do
  cur.beginPath();
  cur.moveTo(0, 0); cur.lineTo(0, 17); cur.lineTo(4.5, 13); cur.lineTo(7.5, 19.5); cur.lineTo(10, 18.3);
  cur.lineTo(7.2, 12); cur.lineTo(12.5, 12); cur.closePath();
  cur.fillStyle = '#111'; cur.strokeStyle = '#fff'; cur.lineWidth = 1.4; cur.lineJoin = 'round';
  cur.fill(); cur.stroke(); cur.restore();
}

// ── One frame ────────────────────────────────────────────────────────────────
let next = 0;
function demoStep(i) {
  const t = i / FPS;
  const [mx, my] = track(MOUSE, t);
  const jitter = clickTimes.some(c => t > c - 0.05 && t < c + 0.2) ? Math.sin(t * 60) * 2 : 0;
  dispatchEvent(new MouseEvent('mousemove', { clientX: mx + jitter, clientY: my }));

  if (t >= 1.0 && t < 2.3) typed = PROMPT.slice(0, Math.floor(((t - 1.0) / 1.2) * PROMPT.length));
  while (next < ACTIONS.length && ACTIONS[next][0] <= t) {
    const a = ACTIONS[next++][1];
    if (a === 'click') {
      ripples.push({ x: mx, y: my, t });
      dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: mx, clientY: my }));
    } else a();
  }
  renderTerm(t);
  frame(T0 + i * (1000 / FPS));
  drawCursor(mx + jitter, my, t);

  // Camera: look at the guys (and the cursor), or at the terminal when nobody is out.
  const guys = army.filter(g => !g.leaving && g.x > 0 && g.x < 1440);
  let focus = { x: 720, y: 430 };
  if (guys.length) {
    const gx = guys.reduce((s, g) => s + g.x, mx) / (guys.length + 1);
    const gy = guys.reduce((s, g) => s + g.y - 70, my) / (guys.length + 1);
    focus = { x: gx, y: gy };
  }
  const fixed = FOCUS.find(([a, b]) => t >= a && t < b);
  if (fixed) focus = fixed[2];
  const [zoom] = track(ZOOM, t);
  const badge = BADGES.find(([a, b]) => t >= a && t < b);
  const caption = CAPTIONS.find(([a, b]) => t >= a && t < b);
  return {
    t, zoom, focus,
    badge: badge ? { keys: badge[2], age: t - badge[0], left: badge[1] - t } : null,
    caption: caption ? { text: caption[2], age: t - caption[0], left: caption[1] - t } : null,
  };
}
