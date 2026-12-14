// shipit4claude: main process.
// One transparent window spread over every screen, a tray icon,
// and one global shortcut per effect. Nothing here ever sends a key to another app.
const fs = require('fs');
const http = require('http');
const path = require('path');
const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, screen, globalShortcut } = require('electron');

// Only one copy at a time (shortcuts and the hook port are global).
if (!app.requestSingleInstanceLock()) app.exit(0);

// X11 needs this for a truly transparent window.
if (process.platform === 'linux') app.commandLine.appendSwitch('enable-transparent-visuals');

const EFFECTS = {
  guy:  { label: '🕴️ Whip guy', accelerator: 'CommandOrControl+Alt+F' },
  nuke: { label: '☢️ Nuke',     accelerator: 'CommandOrControl+Alt+N' },
};
const ADD_GUY = 'CommandOrControl+Alt+A';
const HATS = { auto: '🎅 Auto (Santa in December)', cowboy: '🤠 Cowboy', explorer: '🧭 Explorer', party: '🥳 Party', crown: '👑 Crown', none: 'No hat' };
const HOOK_PORT = 47123;   // hooks/notify.sh posts Claude Code events here
const pretty = acc => acc.replace('CommandOrControl', process.platform === 'darwin' ? 'Cmd' : 'Ctrl');

const state = { tray: null, win: null, ready: false, pending: null, effect: 'guy' };

// ── Settings (saved in the user data folder) ─────────────────────────────────
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
let settings = { hat: 'auto', target: true, reactions: true };

function loadSettings() {
  try { settings = { ...settings, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) }; } catch { /* first run */ }
}

function setSetting(key, value) {
  settings[key] = value;
  try { fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2)); } catch (e) { console.warn('cannot save settings:', e.message); }
  send('settings', settings);
  refreshMenu();
}

function send(channel, data) { if (state.win && state.ready) state.win.webContents.send(channel, data); }

// ── Screens ──────────────────────────────────────────────────────────────────
// The window covers the bounding box of all displays. The page also gets each
// display's rectangle, so nothing is ever placed in a corner no screen shows.
function desktopBounds() {
  const all = screen.getAllDisplays().map(d => d.bounds);
  const left = Math.min(...all.map(b => b.x));
  const top = Math.min(...all.map(b => b.y));
  const right = Math.max(...all.map(b => b.x + b.width));
  const bottom = Math.max(...all.map(b => b.y + b.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

function sendDisplays() {
  if (!state.win || !state.ready) return;
  const origin = desktopBounds();
  state.win.webContents.send('displays', screen.getAllDisplays().map(({ bounds: b }) => ({
    x: b.x - origin.x, y: b.y - origin.y, width: b.width, height: b.height,
  })));
}

function onDisplaysChanged() {
  if (!state.win) return;
  state.win.setBounds(desktopBounds());
  sendDisplays();
}

// ── Overlay window ───────────────────────────────────────────────────────────
function createWindow() {
  const bounds = desktopBounds();
  const win = new BrowserWindow({
    ...bounds,
    transparent: true,
    frame: false,
    focusable: false,   // never takes keyboard focus: your terminal keeps it
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      autoplayPolicy: 'no-user-gesture-required',
    },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setBounds(bounds);   // some window managers clamp to the primary screen on creation
  win.loadFile(path.join(__dirname, 'overlay', 'overlay.html'));
  win.webContents.on('did-finish-load', () => {
    state.ready = true;
    sendDisplays();
    send('settings', settings);
    if (state.pending) { win.webContents.send('spawn', state.pending); state.pending = null; }
  });
  win.on('closed', () => Object.assign(state, { win: null, ready: false, pending: null }));
  state.win = win;
}

function spawn(effect) {
  if (!state.win) createWindow();
  state.win.showInactive();   // show without stealing focus
  if (state.ready) state.win.webContents.send('spawn', effect);
  else state.pending = effect;
}

// Same shortcut again puts the effect away; another effect's shortcut switches to it.
function toggle(effect = state.effect) {
  const visible = state.win && state.win.isVisible();
  if (visible && effect === state.effect) {
    state.win.webContents.send('put-away');
    return;
  }
  state.effect = effect;
  refreshMenu();
  spawn(effect);
}

// Army: one more guy, or the first one if none is out.
function addGuy() {
  const visible = state.win && state.win.isVisible();
  if (visible && state.effect === 'guy') send('add-guy');
  else toggle('guy');
}

ipcMain.on('hide', () => { if (state.win) state.win.hide(); });

// ── Claude Code events ───────────────────────────────────────────────────────
// hooks/notify.sh forwards each hook's JSON here. Only a few harmless facts reach the page
// (never the prompt, the commands or their output). The custom header keeps web pages out:
// a browser cannot send it to another origin without a CORS preflight, which we never answer.
const WAITING = new Set(['permission_prompt', 'idle_prompt', 'agent_needs_input', 'elicitation_dialog']);

function claudeFacts(hook) {
  return {
    event: String(hook.hook_event_name || ''),
    interrupted: hook.is_interrupt === true,
    waitingForYou: WAITING.has(hook.notification_type),
  };
}

function startHookServer() {
  const server = http.createServer((req, res) => {
    if (req.method !== 'POST' || req.url !== '/event' || req.headers['x-shipit'] !== '1') {
      res.writeHead(404).end();
      return;
    }
    let body = '';
    req.setEncoding('utf8');
    req.on('data', chunk => { body += chunk; if (body.length > 2e6) req.destroy(); });
    req.on('end', () => {
      res.writeHead(204).end();
      let hook;
      try { hook = JSON.parse(body); } catch { return; }
      if (settings.reactions) send('claude', claudeFacts(hook));
    });
  });
  server.on('error', e => console.warn(`Claude Code reactions off: port ${HOOK_PORT} unavailable (${e.code})`));
  server.listen(HOOK_PORT, '127.0.0.1');
}

// ── Tray ─────────────────────────────────────────────────────────────────────
function refreshMenu() {
  state.tray.setContextMenu(Menu.buildFromTemplate([
    ...Object.entries(EFFECTS).map(([key, { label, accelerator }]) => ({
      label: `${label}  (${pretty(accelerator)})`,
      type: 'radio',
      checked: state.effect === key,
      click: () => toggle(key),
    })),
    { label: `➕ One more guy  (${pretty(ADD_GUY)})`, click: addGuy },
    { type: 'separator' },
    { label: 'Hat', submenu: Object.entries(HATS).map(([key, label]) => ({
      label, type: 'radio', checked: settings.hat === key, click: () => setSetting('hat', key),
    })) },
    { label: '🐹 Robot in a wheel', type: 'checkbox', checked: settings.target, click: i => setSetting('target', i.checked) },
    { label: '🤖 React to Claude Code', type: 'checkbox', checked: settings.reactions, click: i => setSetting('reactions', i.checked) },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]));
}

// ── Lifecycle ────────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  loadSettings();
  startHookServer();
  state.tray = new Tray(nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'tray.png')));
  state.tray.setToolTip('shipit4claude: visual whip, no keys sent');
  state.tray.on('click', () => toggle());   // macOS / Windows; on Ubuntu use the menu
  refreshMenu();

  for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) {
    screen.on(event, onDisplaysChanged);
  }

  for (const [key, { accelerator }] of Object.entries(EFFECTS)) {
    if (!globalShortcut.register(accelerator, () => toggle(key))) {
      console.warn(`shortcut ${pretty(accelerator)} already taken: use the tray menu`);
    }
  }
  if (!globalShortcut.register(ADD_GUY, addGuy)) console.warn(`shortcut ${pretty(ADD_GUY)} already taken: use the tray menu`);
});

app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', e => e.preventDefault());   // stay alive in the tray
