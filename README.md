<div align="center">

<img src="resources/icon.svg" alt="Dormer logo" width="96" height="96" />

<h1>Dormer</h1>

<p>
  A Jellyfin client for 2015 Samsung TVs (Tizen 2.3).<br />
  Plain ES5, no framework, about 70 KB.
</p>

[![Latest release](https://img.shields.io/github/v/release/billbob-space/dormer?include_prereleases&label=release)](https://github.com/billbob-space/dormer/releases)
[![CI](https://github.com/billbob-space/dormer/actions/workflows/ci.yml/badge.svg)](https://github.com/billbob-space/dormer/actions/workflows/ci.yml)
[![License: MPL-2.0](https://img.shields.io/badge/license-MPL--2.0-blue)](LICENSE)

<p>
  <a href="https://github.com/billbob-space/dormer/releases"><b>Download</b></a>
  &middot;
  <a href="docs/INSTALL.md">Install guide</a>
  &middot;
  <a href="docs/COMPATIBILITY.md">Tested TVs</a>
  &middot;
  <a href="https://github.com/billbob-space/dormer/issues/new?template=tv.yml">Report how it runs on your TV</a>
</p>

<img src="docs/images/home.jpg" alt="Home screen: continue watching and recently added movies" width="900" />

</div>

Those TVs run a WebKit from 2014. Dormer is written for it from scratch, and plays video with the TV's own player (AVPlay).

Beta, tested on one TV. Unofficial: not affiliated with Jellyfin or Samsung.

## Features

- **Browse** continue watching, next up, latest additions, libraries and favorites; **search**.
- **Explore** movies and shows: seasons, episodes, cast, similar titles, sorting and filters, jump to a letter.
- **Play** directly with the TV's player, or **transcode** on the server when the TV refuses a file.
- **Resume**, chapters, seek thumbnails, **skip** intro and credits, next episode.
- **Pick** audio tracks and subtitles, with adjustable size and delay.
- **Sign in** with Quick Connect or a password; the password is never stored.
- Two themes, English and French. Titles, descriptions, genres, library and track names stay in the language your server gives.

| | |
|---|---|
| ![Movie page](docs/images/movie.jpg) | ![Show page with its episodes](docs/images/show.jpg) |
| ![Playback, paused](docs/images/playback.jpg) | ![The Classic theme](docs/images/classic.jpg) |

### What it does not do

- Music, photos, books or live TV: movies and shows only.
- Instant pause: **pausing closes the stream**, and resuming takes 3 to 5 seconds. The TV's own pause froze it, sometimes for a long time, so Dormer never uses it.
- Modern HTTPS: this TV only knows old cipher suites, see [HTTPS](docs/COMPATIBILITY.md#https). Plain HTTP on your local network works.

## Installation

Samsung does not distribute Dormer: you send it to the TV yourself, once.

### Requirements

- A 2015 Samsung TV on Tizen 2.3, in developer mode.
- A Jellyfin server the TV can reach.
- A computer on the same network (Windows, macOS or Linux).

### Steps

The simplest way is [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung), a free installer that makes the certificate and sends the app, without Tizen Studio:

1. Put the TV in developer mode with your computer's address.
2. In Apps2Samsung, choose a **Tizen** certificate, and add `https://github.com/billbob-space/dormer` to your sources.
3. Install Dormer.

Details, and the way with Tizen Studio: [docs/INSTALL.md](docs/INSTALL.md).

> [!WARNING]
> If your Jellyfin account is allowed to delete media, Dormer shows "Delete…" on movie, episode, show and season pages. It asks twice, then the server erases the files for good. Use an account without that permission if you do not want it.

## Privacy

The TV connects to the server you type, and nowhere else: no telemetry, no analytics.

## For developers

Try the real app in a browser, with an on-screen remote and a fake server. Needs Node.js 22 or later and ffmpeg:

```sh
npm ci
sh bench/make-media.sh
node bench/prototype.js   # then open http://127.0.0.1:18950
```

`npm test` runs the unit tests. [CONTRIBUTING.md](CONTRIBUTING.md) has the rest.

| Folder | Contents |
|---|---|
| `src` | The app, TypeScript compiled to ES5 |
| `test` | Unit tests |
| `bench` | Fake server, browser prototype, TV simulations |
| `tools` | Packaging and TV install scripts |

## Help

[Report how it runs on your TV](https://github.com/billbob-space/dormer/issues/new?template=tv.yml) · [Report a bug](https://github.com/billbob-space/dormer/issues/new?template=bug.yml) · [Security](SECURITY.md)

## License and credits

[MPL-2.0](LICENSE). Most of this code was written by an AI assistant (Claude), directed and tested on a real TV by a human. It comes with automated tests, but read it with that in mind.

Pictures: open movies by the Blender Foundation, [credits](docs/images/CREDITS.md). Jellyfin is a trademark of the Jellyfin project; Samsung and Tizen are trademarks of their owners.
