# shipit4claude 🪢

**Whip-cracking stickmen over your screen that react to what Claude Code is doing.**

Purely visual: no key is ever sent, so Claude is never interrupted. Your agent keeps working,
you just feel better.

<p align="center"><img src="docs/demo.gif" alt="shipit4claude demo: stickmen crack whips, chain combos, panic when a test fails and celebrate when Claude ships" width="800"></p>

> Not affiliated with Anthropic. "Claude" is a trademark of Anthropic.
> Inspired by the idea of [OpenWhip](https://github.com/GitFrog1111/OpenWhip); all code, sounds and icons here are original.

## Install

**As a Claude Code plugin** (recommended: the reactions to Claude Code work out of the box):

```
/plugin install shipit4claude --marketplace BryanBradfo/shipit4claude
```

Then, in any session: `/shipit4claude:start` to bring the guys out, `/shipit4claude:stop` to quit.
Older Claude Code versions: `/plugin marketplace add BryanBradfo/shipit4claude`, then
`/plugin install shipit4claude@shipit4claude`.

**Without the plugin**:

```bash
npx shipit4claude          # start (also: stop, restart, status)
npx shipit4claude hooks    # optional: let the guys react to Claude Code (unhooks to undo)
```

Needs Node.js 18+. The first start downloads Electron (about 100 MB), once.

## Effects

| Shortcut | Effect | How it works |
|---|---|---|
| `Ctrl+Alt+F` | 🕴️ **Whip guy** | A stickman walks to your cursor, on any screen. **Left click**: he cracks his whip. |
| `Ctrl+Alt+A` | ➕ **One more guy** | Build an army (up to 5). They line up on both sides of the cursor and strike in turn. |
| `Ctrl+Alt+N` | ☢️ **Nuke** | Every **left click** drops a bomb right there. |

- The same shortcut again puts the effect away; another effect's shortcut switches to it.
- **Right click** puts away whatever is out.
- The tray icon menu does the same, plus hats, the robot, reactions and **Quit**.

While an effect is out, the transparent overlay takes your mouse clicks (never your keyboard):
put it away to click in your editor again. Your terminal keeps the keyboard focus.

### Combos

Cracks less than a second apart chain up: `x3 COMBO`, `x5 MEGA COMBO`, `x10 ULTRA SHIP`,
`x20 GODLIKE`, with bigger shakes and sparks. Past x5 the guys start sweating.

### Personality

Stop clicking and they get bored: they check their watch, tap their foot, sit down with a yawn,
then fall asleep. After 40 cracks a guy takes a coffee break.

### The robot in a wheel

A little robot runs in a hamster wheel in front of the first guy. Cracks that land near it make it
run faster; push it too hard and it smokes, then overheats. Toggle it in the tray menu.

### Hats

Tray menu → **Hat**: cowboy, explorer, party, crown, or none. **Auto** puts a Santa hat on in
December, with snow.

### Reacting to Claude Code

With Claude Code hooks installed, the guys react to what Claude is really doing:

| Claude Code | The guys |
|---|---|
| you send a prompt | "ON IT!" |
| Claude goes silent for 30 s while working | they get impatient (watch, foot tapping) |
| ... for 60 s | they start whipping on their own |
| a tool call fails | panic |
| Claude needs your permission or your answer | they point: "YOUR TURN!" |
| Claude finishes | confetti and "SHIPPED!" |

With the plugin, the hooks come with it: nothing to do. Without it:

```bash
npx shipit4claude hooks      # adds the hooks to ~/.claude/settings.json (backup kept next to it)
npx shipit4claude unhooks    # removes them, leaving your other settings and hooks untouched
```

The hooks run in the background (`async`), print nothing and always succeed: they can never slow
down, block or change Claude. Each one sends only three facts to `127.0.0.1:47123`: the event name,
the notification type and whether a failure was an interruption. Your prompts, commands, outputs
and files never leave the hook. When the app is not running, the hook does nothing.

## Notes

- Logs: `~/.cache/shipit4claude/app.log`.
- Works on Linux (X11) and should work on macOS and Windows (not tested yet).
  Several screens are supported, including layouts where screens do not line up.
- Ubuntu 24.04+ blocks Chromium's default sandbox for apps like this one. Unless Electron's
  `chrome-sandbox` helper is owned by root with mode 4755, the app starts with `--no-sandbox`,
  which is fine here: it only ever displays its own local files, under a strict content policy.

## Develop

```bash
npm install
./shipit.sh            # same as the shipit4claude command, from this checkout
```

The demo GIF is rendered from the real code: `demo/record.js` plays the scripted scene in
`demo/timeline.js` frame by frame, and `demo/compose.py` adds the camera moves, keystrokes and captions.

```bash
npx electron demo/record.js /tmp/raw && python3 demo/compose.py /tmp/raw /tmp/frames
ffmpeg -framerate 30 -i /tmp/frames/c%04d.png -vf "fps=20,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=192:stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a" docs/demo.gif
```

## Tweak it

- Whip physics: `ROPE` in `src/overlay/rope.js`. Raise `invMassTip` or shorten `GUY.strike`
  (`src/overlay/guy.js`) for a more violent crack.
- Words that pop at each crack and combo tiers: `WORDS` and `COMBO_TIERS` in `src/overlay/fx.js`.
- Moods and army: `GUY` in `src/overlay/guy.js`. Robot: `WHEEL` in `src/overlay/target.js`.
- Hats: `drawHat` in `src/overlay/style.js`.
- Shortcuts: `EFFECTS` and `ADD_GUY` in `src/main.js`.

## Layout

```
bin/cli.js             the shipit4claude command (start, stop, hooks...)
src/main.js            tray, shortcuts, one transparent window over all screens
src/preload.js         the page can only hide itself and listen: no keyboard access
src/overlay/           canvas, physics, guys, robot, hats, Claude reactions, synthesized sounds
hooks/                 Claude Code hook (notify.sh), plugin hooks.json, installer for non-plugin use
commands/              the plugin's /shipit4claude:start and :stop
.claude-plugin/        plugin and marketplace manifests
demo/                  renders docs/demo.gif from the real code
assets/                icons
prototype/index.html   the first browser prototype (open it directly in a browser)
```

## License

MIT, see [LICENSE](LICENSE).
