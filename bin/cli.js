#!/usr/bin/env node
// shipit4claude command line.
//   shipit4claude [start]   start in the background (the terminal stays free)
//   shipit4claude stop      stop
//   shipit4claude restart   restart
//   shipit4claude status    is it running?
//   shipit4claude hooks     add Claude Code hooks to ~/.claude/settings.json (not needed with the plugin)
//   shipit4claude unhooks   remove them
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const STATE = path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache'), 'shipit4claude');
const PID = path.join(STATE, 'app.pid');
const LOG = path.join(STATE, 'app.log');

const SHORTCUTS = process.platform === 'darwin'
  ? 'Cmd+Alt+F whip guy · Cmd+Alt+A one more · Cmd+Alt+N nuke'
  : 'Ctrl+Alt+F whip guy · Ctrl+Alt+A one more · Ctrl+Alt+N nuke';

function runningPid() {
  try {
    const pid = Number(fs.readFileSync(PID, 'utf8'));
    process.kill(pid, 0);   // throws if the process is gone
    return pid;
  } catch { return null; }
}

// Path to the Electron binary, downloading it if the package's install script was skipped
// (recent npm versions block install scripts unless allowed).
function electronBinary() {
  const pkg = path.dirname(require.resolve('electron/package.json', { paths: [ROOT] }));
  const pathFile = path.join(pkg, 'path.txt');
  if (!fs.existsSync(pathFile)) {
    console.log('Downloading Electron (first run only)...');
    const r = spawnSync(process.execPath, [path.join(pkg, 'install.js')], { stdio: 'inherit' });
    if (r.status !== 0) { console.error('❌ Could not download Electron.'); process.exit(1); }
  }
  return path.join(pkg, 'dist', fs.readFileSync(pathFile, 'utf8').trim());
}

// Ubuntu 24.04+ blocks Chromium's default sandbox for unprivileged apps. The fix needs root
// (chrome-sandbox owned by root, mode 4755); without it we start with --no-sandbox, which is
// acceptable here: the app only ever displays its own local files, under a strict CSP.
function sandboxArgs(binary) {
  if (process.platform !== 'linux') return [];
  try {
    const st = fs.statSync(path.join(path.dirname(binary), 'chrome-sandbox'));
    if (st.uid === 0 && (st.mode & 0o4777) === 0o4755) return [];
  } catch { /* no helper */ }
  return ['--no-sandbox'];
}

function start() {
  if (runningPid()) { console.log(`🪢 shipit4claude is already running. ${SHORTCUTS}`); return; }
  const binary = electronBinary();
  fs.mkdirSync(STATE, { recursive: true });
  const log = fs.openSync(LOG, 'a');
  const child = spawn(binary, [...sandboxArgs(binary), ROOT], { detached: true, stdio: ['ignore', log, log] });
  child.unref();
  fs.writeFileSync(PID, String(child.pid));
  setTimeout(() => {
    if (runningPid()) {
      console.log('🪢 shipit4claude is running!');
      console.log(`   ${SHORTCUTS}`);
      console.log('   Right click = put away. `shipit4claude stop` = quit.');
    } else {
      console.error(`❌ shipit4claude did not start. Last lines of ${LOG}:`);
      console.error(fs.readFileSync(LOG, 'utf8').split('\n').slice(-15).join('\n'));
      process.exitCode = 1;
    }
  }, 1500);
}

function stop() {
  const pid = runningPid();
  if (!pid) { console.log('shipit4claude is not running.'); return false; }
  try { process.kill(-pid); } catch { process.kill(pid); }   // the whole process group
  fs.rmSync(PID, { force: true });
  console.log('🪢 shipit4claude stopped.');
  return true;
}

const hooks = extra => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'hooks', 'install.js'), ...extra], { stdio: 'inherit' });
  process.exitCode = r.status;
};

switch (process.argv[2] || 'start') {
  case 'start':   start(); break;
  case 'stop':    stop(); break;
  case 'restart': if (stop()) setTimeout(start, 800); else start(); break;
  case 'status':  console.log(runningPid() ? '🪢 shipit4claude is running.' : 'shipit4claude is not running.'); break;
  case 'hooks':   hooks([]); break;
  case 'unhooks': hooks(['--remove']); break;
  default:
    console.log('Usage: shipit4claude [start|stop|restart|status|hooks|unhooks]');
    process.exitCode = 2;
}
