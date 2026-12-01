#!/bin/sh
# tv-test.sh "<scenario>": builds in test mode (this computer's fake server), installs, launches. Scenario steps: src/scenario.ts
cd "$(dirname "$0")/.."; . ./local.env; node_modules/.bin/tsc -p . || exit 1
node tools/assemble.js build/tv-test "{\"mode\":\"test\",\"server\":\"http://$COMPUTER:18790\",\"account\":{\"token\":\"x\",\"user\":\"u\"},\"traces\":\"$TRACES\",\"scenario\":\"$1\"}"
tools/tv-install.sh build/tv-test test
