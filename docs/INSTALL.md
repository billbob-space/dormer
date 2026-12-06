# Install

Two ways. Both were used on the one TV tested (Samsung UE40JU6000, 2015, Tizen 2.3) from a Mac. Menus may differ on other models. Dormer is a separate app: it does not replace other Jellyfin apps.

- **[Apps2Samsung](#with-apps2samsung)**: a free installer for Windows, macOS and Linux. It makes the certificate and sends the app for you. No Tizen Studio.
- **[Tizen Studio](#with-tizen-studio)**: Samsung's SDK. For developers, or to sign with your own certificate.

The TV only accepts updates signed with the same certificate as the installed copy. To switch from one way to the other, uninstall Dormer first (you will type the server address and sign in again).

## With Apps2Samsung

[Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung) is not part of Dormer. Tested with its command-line version 3.3.1 on 2026-12-06.

1. Put the TV in developer mode, with this computer's address: see [step 2 below](#2-put-the-tv-in-developer-mode).
2. Install Apps2Samsung from its [releases](https://github.com/Apps2Samsung/Apps2Samsung/releases).
3. In *Settings > Installing > Signing*, choose a **Tizen** certificate. It needs no Samsung account, and the 2015 TV accepts it. The default, a Samsung certificate, asks you to sign in to a Samsung account.
4. In *Settings > Installing > Your sources*, add `https://github.com/billbob-space/dormer`. Dormer then shows up in the app list, from the latest release. You can also download `Dormer-unsigned.wgt` from the [releases](../../../releases) and use *Install a file…*.
5. Install Dormer on the TV.

Apps2Samsung 3.3.1 says "Developer mode off" on this TV even when it is on, and cannot list its apps. Continue anyway: the install works.

With the command-line version:

```sh
apps2samsung-cli install Dormer --tv <tv address> --tizen-cert public --yes --launch \
  --source https://github.com/billbob-space/dormer
```

`--yes` goes past the wrong "Developer mode off" warning.

## With Tizen Studio

### 1. Build, or download

You need Node.js 22 or later.

```sh
npm ci
npm run build
```

The app is in `build/app`.

Each [release](../../../releases) also carries a ready-made `Dormer-unsigned.wgt` (a zip of that folder) with its SHA-256. A TV refuses it as it is: unzip it into `build/app`, then go on with step 2.

### 2. Put the TV in developer mode

1. On the TV, open the Apps panel and type `1` `2` `3` `4` `5` with the remote's number pad.
2. Turn *Developer mode* on and enter the IP address of your computer.
3. Restart the TV.

The TV only accepts that computer: if its address changes, do this again.

### 3. Make a certificate

Install [Tizen Studio](https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/installing-tv-sdk.html), then create an author certificate and a security profile in its Certificate Manager. On the tested TV a plain *Tizen* profile with the default public distributor certificate is enough. Newer TVs usually need a *Samsung* certificate that lists the TV.

Keep the author certificate: updates must be signed with the same one, otherwise the TV refuses them.

### 4. Package and send

```sh
cp local.env.example local.env    # then fill in TV and PROFILE
tools/tv-install.sh build/app dormer
```

The script packages and signs the app, closes it on the TV if it is running, installs over it and launches it. It never uninstalls anything. It expects Tizen Studio in `~/tizen-studio`; set `TIZEN` in `local.env` otherwise.

By hand, in `build/app`:

```sh
tizen package -t wgt -s <profile> -o .. -- .
sdb connect <tv address>:26101
tizen install -s <tv address>:26101 -n Dormer.wgt -- ..
```

## First start

Type your server's address (for example `192.168.1.10:8096`), then sign in with Quick Connect (a code you approve on your phone or computer) or with your username and password.

## Update

With Apps2Samsung, install Dormer again (or `apps2samsung-cli update Dormer --tv <tv address> --tizen-cert public --yes`). With Tizen Studio, build again and run the same script. Either way, use the same way as the first install: your account and settings stay on the TV.

## Other tools

Other third-party installers can sign and send a `.wgt` you built. Only Apps2Samsung has been tested with Dormer. If you try another one, please [report it](../../../issues/new/choose).
