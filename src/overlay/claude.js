// Reactions to what Claude Code is really doing. Events come from Claude Code hooks
// (hooks/notify.sh) through the main process. Still purely visual: nothing is sent back.

const QUIET_IMPATIENT = 30;   // s of silence while Claude works: the guys get impatient
const QUIET_WHIP = 60;        // s of silence: they start whipping on their own
const AUTO_WHIP_EVERY = 3;

const claude = { working: false, lastEvent: -Infinity, lastAuto: 0 };

const claudeIsQuiet = () =>
  settings.reactions && claude.working && clock - claude.lastEvent > QUIET_IMPATIENT;

const claudeIsBusy = () => settings.reactions && claude.working;

window.shipit.onClaude(ev => {
  if (!settings.reactions) return;
  claude.lastEvent = clock;
  const lead = army.find(g => !g.leaving);
  switch (ev.event) {
    case 'UserPromptSubmit':
      claude.working = true;
      if (lead) floatText(lead.x, lead.y - 130, pick(['ON IT!', 'GO GO GO!', "LET'S SHIP!"]), '#16a34a', 18, 1.5);
      break;
    case 'PreToolUse':
    case 'PostToolUse':
      claude.working = true;
      clearPointing();
      break;
    case 'PostToolUseFailure':
      claude.working = true;
      if (!ev.interrupted) reactAll('panic', 2.5);
      break;
    case 'Notification':   // Claude is waiting for you (permission or input)
      if (ev.waitingForYou) reactAll('point', 8);
      break;
    case 'Stop':
      claude.working = false;
      reactAll('cheer', 2.5);
      if (lead) {
        confetti(lead.x, lead.y - 100, 120);
        popText(lead.x, lead.y - 150, 'SHIPPED!', '#16a34a', 44, 1.4);
        crackSound(true);
      }
      break;
    case 'SessionEnd':
      claude.working = false;
      break;
  }
});

function clearPointing() {
  for (const g of army) if (g.event && g.event.mood === 'point') g.event = null;
}

// Called every frame: long silence while working means the whips come out by themselves.
function updateClaude() {
  if (!claudeIsQuiet() || !army.length) return;
  if (clock - claude.lastEvent > QUIET_WHIP && clock - claude.lastAuto > AUTO_WHIP_EVERY) {
    claude.lastAuto = clock;
    const keep = lastClick;
    strikeAll();
    lastClick = keep;   // an automatic strike is not you clicking
  }
}
