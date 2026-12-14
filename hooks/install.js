#!/usr/bin/env node
// Adds (or removes) the shipit4claude hooks in ~/.claude/settings.json.
//   node hooks/install.js            install
//   node hooks/install.js --remove   uninstall
// Keeps every other setting and hook untouched, and writes a backup first.
const fs = require('fs');
const os = require('os');
const path = require('path');

const EVENTS = ['UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PostToolUseFailure', 'Notification', 'Stop', 'SessionEnd'];
const NOTIFY = path.resolve(__dirname, 'notify.sh');
const FILE = path.join(os.homedir(), '.claude', 'settings.json');
const remove = process.argv.includes('--remove');

let settings = {};
if (fs.existsSync(FILE)) {
  const raw = fs.readFileSync(FILE, 'utf8');
  try { settings = JSON.parse(raw); } catch (e) {
    console.error(`${FILE} is not valid JSON, nothing changed: ${e.message}`);
    process.exit(1);
  }
  fs.writeFileSync(`${FILE}.shipit4claude.bak`, raw, { mode: 0o600 });   // readable by you only, like the original should be
  fs.chmodSync(`${FILE}.shipit4claude.bak`, 0o600);
}

const ours = h => typeof h.command === 'string' && h.command.includes('notify.sh') && h.command.includes('shipit4claude');
settings.hooks = settings.hooks || {};

for (const event of EVENTS) {
  // Drop any previous shipit4claude entry, keep everyone else's.
  const groups = (settings.hooks[event] || [])
    .map(g => ({ ...g, hooks: (g.hooks || []).filter(h => !ours(h)) }))
    .filter(g => g.hooks.length);
  if (!remove) groups.push({ hooks: [{ type: 'command', command: `"${NOTIFY}"`, async: true, timeout: 5 }] });
  if (groups.length) settings.hooks[event] = groups;
  else delete settings.hooks[event];
}
if (!Object.keys(settings.hooks).length) delete settings.hooks;

fs.mkdirSync(path.dirname(FILE), { recursive: true });
fs.writeFileSync(FILE, JSON.stringify(settings, null, 2) + '\n');
console.log(remove
  ? `🪢 shipit4claude hooks removed from ${FILE}`
  : `🪢 shipit4claude hooks installed in ${FILE} (${EVENTS.length} events). New Claude Code sessions will use them.`);
