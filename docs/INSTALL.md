# Install

These are the steps used on the one TV tested (Samsung UE40JU6000, 2015, Tizen 2.3) from a Mac with Tizen Studio (CLI 2.5.25). Menus may differ on other models. Dormer is a separate app: it does not replace other Jellyfin apps.

## 1. Build, or download

You need Node.js 22 or later.

```sh
npm ci
npm run build
```

The app is in `build/app`.

Each [release](../../../releases) also carries a ready-made `Dormer-unsigned.wgt` (a zip of that folder) with its SHA-256. A TV refuses it as it is: unzip it into `build/app`, then go on with step 2.

## 2. Put the TV in developer mode

1. On the TV, open the Apps panel and type `1` `2` `3` `4` `5` with the remote's number pad.
2. Turn *Developer mode* on and enter the IP address of your computer.
3. Restart the TV.

The TV only accepts that computer: if its address changes, do this again.

## 3. Make a certificate

Install [Tizen Studio](https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/installing-tv-sdk.html), then create an author certificate and a security profile in its Certificate Manager. On the tested TV a plain *Tizen* profile with the default public distributor certificate is enough. Newer TVs usually need a *Samsung* certificate that lists the TV.

Keep the author certificate: updates must be signed with the same one, otherwise the TV refuses them.

## 4. Package and send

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

## 5. First start

Type your server's address (for example `192.168.1.10:8096`), then sign in with Quick Connect (a code you approve on your phone or computer) or with your username and password.

## Update

Build again and run the same script. Your account and settings stay on the TV.

## Other tools

Third-party installers can sign and send a `.wgt` you built. None has been tested with Dormer on Tizen 2.3 yet. If you try one, please [report it](../../../issues/new/choose).
