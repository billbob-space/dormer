#!/bin/sh
# states.sh <folder>: screenshots of rare states against the fake server
cd "$(dirname "$0")/.."; [ -f local.env ] && . ./local.env; mkdir -p "$1"
[ -f bench/media/p1.jpg ] || sh bench/make-media.sh || exit 1
node_modules/.bin/tsc -p . || exit 1
node tools/assemble.js build/sim-states '{"mode":"test","language":"en","server":"http://127.0.0.1:18890","account":{"token":"x","user":"u"}}' >/dev/null
HOST=127.0.0.1 node bench/fake-server.js 18890 "$PWD/build/sim-states" & S=$!; sleep 1; perl -e 'alarm 100; exec @ARGV' "${PHANTOM:-phantomjs}" bench/states.js 18890 "$1/"; kill $S
