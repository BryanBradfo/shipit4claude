#!/usr/bin/env bash
# Development shortcut: same as the `shipit4claude` command, from this checkout.
#   ./shipit.sh [start|stop|restart|status|hooks|unhooks]
exec node "$(dirname "$(readlink -f "$0")")/bin/cli.js" "$@"
