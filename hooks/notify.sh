#!/bin/sh
# Claude Code hook: tells shipit4claude (on localhost) which event just happened.
# Only three harmless facts leave this script: the event name, the notification type and
# whether a failure was an interruption. Prompts, commands and outputs are never sent.
# Runs async, prints nothing and always exits 0, so it can never block or change Claude.
# If the app is not running, curl fails at once and nothing happens.
input=$(cat)
field() {   # value of a simple "key": "word" pair, letters and underscores only
  printf '%s' "$input" | grep -o "\"$1\"[[:space:]]*:[[:space:]]*\"[A-Za-z_]*\"" | head -n 1 | sed 's/.*"\([A-Za-z_]*\)"$/\1/'
}
event=$(field hook_event_name)
[ -n "$event" ] || exit 0
type=$(field notification_type)
interrupt=false
printf '%s' "$input" | grep -q '"is_interrupt"[[:space:]]*:[[:space:]]*true' && interrupt=true
printf '{"hook_event_name":"%s","notification_type":"%s","is_interrupt":%s}' "$event" "$type" "$interrupt" |
  curl -s -m 1 -o /dev/null -X POST \
    -H 'X-Shipit: 1' -H 'Content-Type: application/json' \
    --data-binary @- http://127.0.0.1:47123/event >/dev/null 2>&1
exit 0
