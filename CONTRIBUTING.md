# Contributing

## Rules of the code

- TypeScript compiled to **ES5**. No ES6 API at run time: the TV's WebKit dates from 2014. No dependency in the app.
- Nothing specific to one person, server or TV in the code. Your own settings go in `local.env`, never committed.
- Every text on screen is in [src/texts.ts](src/texts.ts), in every language.
- The native `avplay.pause()` is never called: it freezes the TV.
- No remote control, no `eval`, no token in the traces.

## Commands

```sh
npm ci
npm test                       # build and unit tests
sh bench/simulate.sh           # 45 tests of the real app in PhantomJS, about 15 minutes
sh bench/simulate.sh tour bar  # only some of them
sh bench/screenshots.sh <dir>  # the README's screenshots
node bench/prototype.js        # the app in your browser, with a remote
```

`npm test` needs Node.js 22 or later. The simulations need [PhantomJS](https://phantomjs.org/) 2.1.1, whose WebKit (538.1) matches the TV's, plus ffmpeg and curl. Put its path in `local.env` (`PHANTOM=`). They only use a fake server on this computer.

## On a real TV

`tools/tv-test.sh "<scenario>"` builds the app in test mode with a scripted scenario, signed in to the fake server on your computer, and installs it. Start the server first:

```sh
sh bench/make-media.sh video   # about 700 MB, once
ALLOWED=<tv address> node bench/fake-server.js 18790
```

The steps of a scenario are described in [src/scenario.ts](src/scenario.ts). Test mode keeps its own storage, but it replaces the installed app until you install the normal build again. The `video` media and the fake server are silent on purpose.

Never install while something is playing.

## Pull requests

Small ones, one subject each, with a test. Say on which TV you tried it, or that you did not. If an AI wrote part of it, say so.
