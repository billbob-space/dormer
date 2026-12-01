#!/bin/sh
# screenshots.sh <folder>: the README's screenshots (pictures: see docs/images/CREDITS.md)
cd "$(dirname "$0")/.."; [ -f local.env ] && . ./local.env; mkdir -p "$1"
[ -f bench/media/p1.jpg ] || sh bench/make-media.sh || exit 1
node_modules/.bin/tsc -p . || exit 1
node tools/assemble.js build/sim-shots '{"mode":"test","language":"en","server":"http://127.0.0.1:18891","account":{"token":"x","user":"u"}}' >/dev/null
HOST=127.0.0.1 PROTO=1 node bench/fake-server.js 18891 "$PWD/build/sim-shots" & S=$!; sleep 1; perl -e 'alarm 100; exec @ARGV' "${PHANTOM:-phantomjs}" bench/screenshots.js 18891 "$1/" && perl -e 'alarm 30; exec @ARGV' "${PHANTOM:-phantomjs}" bench/screenshots.js 18891 "$1/" classic; r=$?; kill $S; exit $r
