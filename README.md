# <img src="resources/icon.svg" width="48" alt=""> Dormer

A Jellyfin client for old Samsung TVs (2015, Tizen 2.3).

![Home screen: recently added movies](docs/images/home.jpg)

Those TVs run a WebKit from 2014. Dormer is written for it from scratch: plain ES5, no framework, about 70 KB packaged, and the TV's own player (AVPlay) for the video.

**Status: beta, tested on one TV.** See [what has been tested, and what has not](docs/COMPATIBILITY.md).

Dormer is unofficial. It is not affiliated with Jellyfin or Samsung.

| | |
|---|---|
| ![Movie page](docs/images/movie.jpg) | ![Show page with its episodes](docs/images/show.jpg) |
| ![Playback, paused](docs/images/playback.jpg) | ![The Classic theme](docs/images/classic.jpg) |

Pictures: open movies by the Blender Foundation, [credits](docs/images/CREDITS.md).

## What it does

- Home: continue watching, next up, latest additions, libraries, favorites, search
- Movies and shows: seasons, episodes, cast, similar titles, sorting and filters, jump to a letter
- Direct play through the TV's player, server transcoding when the TV refuses a file
- Resume, chapters, seek thumbnails, skip intro and credits, next episode
- Audio tracks, subtitles (size and delay adjustable)
- Sign in with Quick Connect or a password; the password is never stored
- Two themes, English and French (titles, descriptions, genres, library and track names stay in the language your server gives)

Movies and shows only: no music, photos, books or live TV.

## Before you install

- **Dormer can delete files from your server.** If your Jellyfin account is allowed to delete media, a movie, episode, show or season page shows "Delete…". It asks twice, then the server erases the files for good. Use an account without that permission if you do not want it.
- **Pausing closes the stream**, and resuming takes 3 to 5 seconds. The TV's own pause froze it, sometimes for a long time, so Dormer never uses it.
- The TV connects to the server you type, and nowhere else: no telemetry, no analytics.
- Over HTTPS, this TV only knows old cipher suites: see [HTTPS](docs/COMPATIBILITY.md#https). Plain HTTP on your local network works.

## Install

Samsung does not distribute Dormer. You build it, sign it with your own certificate and send it to the TV: [docs/INSTALL.md](docs/INSTALL.md).

## Try it without a TV

With Node.js 22 or later and ffmpeg:

```sh
npm ci
sh bench/make-media.sh
node bench/prototype.js
```

Then open http://127.0.0.1:18950: the real app, an on-screen remote, a fake server.

## Help

The most useful thing is to [report how it behaves on your TV](../../issues/new/choose). Code: [CONTRIBUTING.md](CONTRIBUTING.md). Security: [SECURITY.md](SECURITY.md).

## Made with AI

Most of this code was written by an AI assistant (Claude), directed and tested on a real TV by a human. It comes with automated tests, but read it with that in mind.

## License

[MPL-2.0](LICENSE). Jellyfin is a trademark of the Jellyfin project; Samsung and Tizen are trademarks of their owners.
