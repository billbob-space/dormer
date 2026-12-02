#!/bin/sh
# simulate.sh [tests...]: builds, then plays each test against a fresh fake server (PhantomJS 2.1.1, see CONTRIBUTING.md)
cd "$(dirname "$0")/.."; [ -f local.env ] && . ./local.env; P="${PHANTOM:-phantomjs}"
command -v "$P" >/dev/null || { echo "PhantomJS not found: install it, or set PHANTOM in local.env"; exit 1; }
[ -f bench/media/p1.jpg ] || sh bench/make-media.sh || exit 1
node_modules/.bin/tsc -p . || exit 1; port=18800; bad=0
for e in ${@:-tour playback resume episode season library search rescue quit burst outage doubleok favorites delay watchedshow flaky sort deletion gone details signIn code account series port extreme session french homeoutage bar intro rewind failurebar failureskip neighbors returns reconnecting heros seasons theme letters shift startup down pauseimage showdeletion}; do port=$((port+1))
 account='{"token":"x","user":"u"}'; case $e in signIn|code|account|port) account=null;; esac
 node tools/assemble.js build/sim-$e "{\"mode\":\"test\",\"language\":\"en\",\"server\":\"http://127.0.0.1:$port\",\"account\":$account,\"traces\":\"\"}" >/dev/null
 ( [ $e = flaky ] && export FLAKY=0.3; [ $e = extreme ] && export EXTREME=1; export HOST=127.0.0.1; exec node bench/fake-server.js $port "$PWD/build/sim-$e" ) & S=$!; sleep 0.6
 { [ $e = outage ] || [ $e = homeoutage ]; } && curl -s -o /dev/null "http://127.0.0.1:$port/__set?down=1"
 r=$(perl -e 'alarm 110; exec @ARGV' "$P" bench/phantom.js $port $e build/cap-$e.png) || r="KO $e (stuck)"
 echo "$r"; case "$r" in ok*) ;; *) bad=1;; esac
 kill $S; wait $S 2>/dev/null; done; exit $bad
