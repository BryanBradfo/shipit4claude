#!/bin/sh
# Claude Code hook: forwards the event JSON (stdin) to shipit4claude on localhost.
# Runs async, prints nothing and always exits 0, so it can never block or change Claude.
# If the app is not running, curl fails at once and nothing happens.
curl -s -m 1 -o /dev/null -X POST \
  -H 'X-Shipit: 1' -H 'Content-Type: application/json' \
  --data-binary @- http://127.0.0.1:47123/event >/dev/null 2>&1
exit 0
