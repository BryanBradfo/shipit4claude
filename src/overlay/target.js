// The target: a little robot running in a hamster wheel next to the first guy.
// Every crack that lands near it speeds it up; run it too hard and it overheats.

const WHEEL = {
  radius:    34,
  ahead:     150,   // px in front of the first guy
  hitRadius: 170,   // a crack this close counts as a hit
  boost:     9,     // rad/s added per hit
  maxSpeed:  40,
  friction:  0.7,   // speed lost per second (exponential)
  hotSpeed:  15,    // above this the robot heats up
  smokeAt:   3,     // heat (s) before smoke
  meltAt:    5,     // heat (s) before it gives up and tumbles
};

const wheel = { x: 0, y: 0, angle: 0, speed: 0, heat: 0, tumble: 0, placed: false, nextPuff: 0 };

const wheelVisible = () => settings.target && army.length > 0 && !army[0].leaving;

function wheelHit(x, y) {
  if (!wheelVisible() || wheel.tumble > 0) return;
  if (Math.hypot(x - wheel.x, y - wheel.y) > WHEEL.hitRadius) return;
  wheel.speed = Math.min(WHEEL.maxSpeed, wheel.speed + WHEEL.boost);
}

function updateWheel(dt) {
  if (!wheelVisible()) { wheel.placed = false; return; }
  const g = army[0];
  const tx = g.x + g.facing * WHEEL.ahead, ty = g.y - WHEEL.radius - 10;
  if (!wheel.placed) Object.assign(wheel, { x: tx, y: ty, placed: true, speed: 0, heat: 0, tumble: 0 });
  wheel.x += (tx - wheel.x) * Math.min(1, 5 * dt);
  wheel.y += (ty - wheel.y) * Math.min(1, 5 * dt);
  wheel.angle += wheel.speed * dt;
  wheel.speed *= Math.exp(-WHEEL.friction * dt);

  if (wheel.tumble > 0) { wheel.tumble -= dt; return; }
  wheel.heat = wheel.speed > WHEEL.hotSpeed ? wheel.heat + dt : Math.max(0, wheel.heat - dt * 0.5);
  if (wheel.heat > WHEEL.smokeAt && clock > wheel.nextPuff) {
    smokePuff(wheel.x, wheel.y + WHEEL.radius - 26);
    wheel.nextPuff = clock + 0.12;
  }
  if (wheel.heat > WHEEL.meltAt) {
    wheel.tumble = 2.2; wheel.heat = 0;
    popText(wheel.x, wheel.y - WHEEL.radius - 20, 'OVERHEATED!', '#dc2626', 26, 1.2);
    sparks(wheel.x, wheel.y, 30, '#f97316', 300, 0.6);
  }
}

function smokePuff(x, y) {
  const p = { x: x + (Math.random() - 0.5) * 8, y, r: 4, t: 0 };
  addEffect({
    update(dt) { p.t += dt; p.y -= 40 * dt; p.x += Math.sin(p.t * 5) * 0.5; p.r += 14 * dt; return p.t < 1.2; },
    draw() {
      ctx.globalAlpha = 0.5 * (1 - p.t / 1.2); ctx.fillStyle = '#6b7280';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    },
  });
}

function drawWheel() {
  if (!wheelVisible() || !wheel.placed) return;
  const { x, y, angle } = wheel, R = WHEEL.radius, f = army[0].facing;
  for (const [color, extra] of [['#fff', 4], ['#374151', 0]]) {
    ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineWidth = 3 + extra;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 18, y + R + 10); ctx.stroke();   // stand
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 18, y + R + 10); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();                             // rim
    ctx.lineWidth = 1.5 + extra;
    for (let i = 0; i < 6; i++) {                                                       // spokes
      const a = angle + (i * Math.PI) / 3;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); ctx.stroke();
    }
  }
  drawRobot(x, y, R, f);
}

// The robot runs at the bottom of the wheel, facing away from the guy (he is being chased).
function drawRobot(cx, cy, R, f) {
  ctx.save();
  if (wheel.tumble > 0) { ctx.translate(cx, cy); ctx.rotate(wheel.angle); ctx.translate(-cx, -cy); }
  const run = f;                                   // runs in the guy's facing direction
  const lean = Math.min(0.35, wheel.speed / 80);
  const bx = cx, by = cy + R - 4;                  // feet on the rim
  ctx.translate(bx, by); ctx.rotate(run * lean); ctx.translate(-bx, -by);
  const phase = wheel.angle * 3;
  const legA = Math.sin(phase) * 6, legB = -legA;
  const hot = Math.min(1, wheel.heat / WHEEL.meltAt);
  for (const [stroke, extra] of [['#fff', 4], ['#111', 0]]) {
    ctx.strokeStyle = stroke; ctx.lineWidth = 2.5 + extra; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx - 3, by - 10); ctx.lineTo(bx - 3 + legA, by); ctx.stroke();   // legs
    ctx.beginPath(); ctx.moveTo(bx + 3, by - 10); ctx.lineTo(bx + 3 + legB, by); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx, by - 32); ctx.lineTo(bx + run * 3, by - 40); ctx.stroke();  // antenna
  }
  ctx.fillStyle = `rgb(${156 + 99 * hot},${163 - 100 * hot},${175 - 120 * hot})`;            // gets red when hot
  ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
  ctx.fillRect(bx - 8, by - 22, 16, 12); ctx.strokeRect(bx - 8, by - 22, 16, 12);            // body
  ctx.fillRect(bx - 6, by - 32, 12, 9); ctx.strokeRect(bx - 6, by - 32, 12, 9);              // head
  ctx.fillStyle = wheel.tumble > 0 ? '#111' : '#22d3ee';
  ctx.fillRect(bx + run * 2 - 1.5, by - 29, 3, 3);                                           // eye
  ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(bx + run * 3, by - 41, 2, 0, 7); ctx.fill();
  ctx.restore();
}
