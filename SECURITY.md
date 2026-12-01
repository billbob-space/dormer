# Security

Please report vulnerabilities privately: on the repository's *Security* tab, *Report a vulnerability*. Do not open a public issue.

Only the latest version is maintained, by one person, in their spare time.

## What Dormer stores on the TV

- The server's address, the access token of your session and your settings, in the app's local storage.
- Never the password.

Signing out erases the token. You can also revoke it from your Jellyfin dashboard (*Devices*).

## Things to know

- Over plain HTTP the token travels unencrypted on your network. The app says so when you sign in.
- 2015 TVs no longer get security updates, and their HTTPS is dated: see [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md#https).
- The app can load from any address (`access origin="*"`), because each person has their own server.
- If your account may delete media, so can anyone holding the remote.
- Traces exist for development, are off in the normal build, are only ever sent to an address chosen at build time, and have tokens removed.
