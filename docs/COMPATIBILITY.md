# Compatibility

Three levels, never mixed: **tested** (measured on a real TV), **declared** (what Dormer tells the server the TV can play) and **not tested**.

## TVs

| TV | Year | System | Dormer | Result |
|---|---|---|---|---|
| Samsung UE40JU6000 | 2015 | Tizen 2.3 (WebKit 538.1) | 0.3.2 to 0.4.4 | Used for real movies. See below. |

No other model has been tested. Dormer asks for Tizen 2.3 or later and the AVPlay player, so newer Samsung TVs may work; nobody has tried. TVs before 2015 (Orsay) cannot run it.

**0.4.0** was installed next to the previous version on 2026-12-01: the identifier `DormerTv01.Dormer` is accepted, and sign-in with Quick Connect, playback, pause and resume, subtitles and switching audio language work, as reported by its user (nothing was timed). The times below come from 0.3.3.

**0.4.6** was installed with Apps2Samsung 3.3.1 (command line, Tizen public certificate) on 2026-12-06, after uninstalling the copy signed with Tizen Studio. Typing the address, Quick Connect, home, a movie page, playback with subtitles, resume at the saved position, pause and resume all worked, against the fake server. Apps2Samsung wrongly reported "Developer mode off" and could not list the TV's apps; the install itself took about 5 s.

## Servers

| Jellyfin | Result |
|---|---|
| 12.4.0 | Tested: real libraries, real playback |
| 10.11 | Only a fake server that announces this version, for the automated tests |

## Measured on the UE40JU6000

Real movies, 0.3.3, direct play over the local network, 3 playbacks:

| | Time |
|---|---|
| First image | 4.4 to 5.9 s |
| Seek | 1.4 s |
| Resume after a pause | about 4.4 s |
| Errors | none |

Dormer 0.4.2 on the TV, against the fake server (silent 1080p H.264, scripted, 2026-12-01). 0.4.3 to 0.4.5 do not change playback. 0.4.4 was installed and opened on the TV; 0.4.5 was not, and only adds a shade to the movie page:

| | Direct play | Transcoded to HLS |
|---|---|---|
| First image | 1.9 s | 1.5 s |
| Seek | 0.7 s | 2.0 s |
| Resume after a 10-minute pause | 3.0 s | 5.1 s |
| File refused by the TV, switch to transcoding | | 2.4 s |
| Longest freeze (leaving a playback after the pause) | 1.5 s | 0.7 s |

0.4.1 on a real show: an episode played to its end, and the next one started by itself.

Home page: usable in about 0.4 s, images in 2.9 to 3.6 s. Right after the TV is switched on it is slower: 2.7 s and 8.4 s.

## Codecs

### Tested with the TV's player (AVPlay)

These come from a separate diagnostic app calling AVPlay, not from Dormer. 31 titles, all mkv and at most 1920 pixels wide, **chosen because they failed in the browser's `<video>` player**, so this is a hard sample. Each run started at 0 and then jumped to 50 % and 90 % of the title; some titles were run several times.

| Video | Audio | Runs that worked | Titles |
|---|---|---|---|
| H.264 8-bit | E-AC3 | 22 of 22 | 11 |
| H.264 8-bit | AC3 | 2 of 6 | 3 (one works, two refused) |
| HEVC 10-bit SDR | E-AC3 | 15 of 17 | 8 (one never starts) |
| HEVC 10-bit SDR | AC3 | 9 of 9 | 4 |
| HEVC 8-bit | E-AC3 | 8 of 8 | 4 |
| HEVC 10-bit HDR10 | E-AC3 | 2 of 2 | 1 |

The refused ones fail with `PLAYER_ERROR_NOT_SUPPORTED_FILE`. One x265 file (WPP, CTB 32) is refused even when remuxed.

AV1 does not play: 0 of 7 in the `<video>` player, which is the only place it was tried.

### Declared to the server

What [src/profile.ts](../src/profile.ts) announces. A line here is not proof.

- Containers: mkv, webm, mp4, m4v, mov, ts, m2ts, avi
- Video: H.264 (8-bit, up to level 5.1), HEVC (Main and Main 10, up to level 5.1), MPEG-2, VC-1, MPEG-4, MS-MPEG4 v3, VP8
- HEVC ranges: SDR, HDR10, HDR10+, HLG, and Dolby Vision only with one of those as base layer. Dolby Vision profile 5 has no such layer: the TV shows it purple and green, so the server transcodes it
- Audio: AAC, MP3, AC3, E-AC3, MP2, PCM, FLAC, Vorbis, DTS
- Subtitles: SRT, VTT, ASS and SSA shown by Dormer as plain text; PGS, DVD and DVB burned in by the server
- Anything else: the server transcodes to HLS

When the TV refuses a file, Dormer asks the server to transcode it.

## HTTPS

The UE40JU6000 speaks TLS 1.2 with SNI, but offers **no ECDHE and no GCM cipher suite**: only DHE and RSA with CBC, and RC4. Your server or proxy has to accept `TLS_RSA_WITH_AES_128_CBC_SHA` or `TLS_RSA_WITH_AES_256_CBC_SHA`, and use a certificate chain the TV knows. Many proxies disable those suites by default, for good reasons: they have no forward secrecy. Proxies written in Go, such as Traefik, do not offer DHE at all.

If that is not acceptable for you, use plain HTTP on your local network only, and do not expose it to the Internet.

## Known limits

- Pausing closes the stream; resuming takes 3 to 5 s.
- Stopping a playback blocks the TV for 0.3 to 1.5 s (native call).
- If the server stops answering during a seek, the TV can freeze for about 31 s (native call).
- Movies and shows only.
- No trailers.

## Not tested

- Any other TV
- A long pause with a real transcoding server (only with the fake one)
- Third-party installers on Tizen 2.3

Deleting was tested on a real server and worked: a movie once, and a whole show (0.4.6). With the media folder mounted read-only, the server answers error 500 and nothing is deleted.

## Add your TV

[Open a "Report your TV" issue](../../../issues/new/choose). Failures are as useful as successes.
