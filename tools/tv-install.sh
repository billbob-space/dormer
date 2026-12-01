#!/bin/sh
# tv-install.sh <folder> <name> [no-launch]: packages, closes the app, installs over it, launches it. Never uninstalls.
set -e; cd "$(dirname "$0")/.."; . ./local.env; U=http://$TV:8001/api/v2/applications/$APP; S=$TV:26101; O="$PWD/packages"; mkdir -p "$O"
TIZEN="${TIZEN:-$HOME/tizen-studio}"
[ -n "$LOGS" ] && tail -5 "$(ls -t "$LOGS"/*.log | head -1)" | grep -q '#/video' && { echo "playback in progress, stopping"; exit 1; } || true
(cd "$1" && "$TIZEN/tools/ide/bin/tizen" package -t wgt -s "$PROFILE" -o "$O" -- . >/dev/null)
mv "$O"/Dormer.wgt "$O/$2.wgt"
curl -s -m 8 -X DELETE $U >/dev/null || true; sleep 3
"$TIZEN/tools/sdb" connect $S >/dev/null
R=$("$TIZEN/tools/ide/bin/tizen" install -s $S -n "$2.wgt" -- "$O" 2>&1 || true); echo "$R" | grep -iE 'success|fail|error' || true
echo "$R" | grep -qi 'success' && ! echo "$R" | grep -qi 'fail' || { echo "installation failed: nothing launched"; exit 1; }; sleep 2
[ "$3" = "no-launch" ] || { echo "launch $(date +%H:%M:%S)"; curl -s -m 8 -X POST $U; }
curl -s -m 8 $U
