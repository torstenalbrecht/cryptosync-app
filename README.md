<p align="center"><img src="res/branding/icon.svg" width="128" alt="CryptoSync icon"></p>

# CryptoSync

**End-to-end encrypted bookmark sync for Chrome, Edge, Brave, Firefox and Android – with your own server.**

CryptoSync syncs your bookmarks between your desktop browsers and lets you access them on Android. Your data is encrypted on your device before it leaves it (AES-GCM, key derived from your password with PBKDF2). The sync service only ever stores ciphertext, so nobody but you can read your bookmarks – not even whoever runs the service.

CryptoSync is a maintained fork of [xBrowserSync](https://github.com/xbrowsersync/app). See [Changes from xBrowserSync](#changes-from-xbrowsersync).

- **Website:** [cryptosync.org](https://cryptosync.org)
- **Server:** [cryptosync-api](https://gitlab.com/privacy-and-activism/cryptosync-api) (Node.js + MongoDB, Docker Compose)
- **Downloads:** [Releases](https://gitlab.com/privacy-and-activism/cryptosync-app/-/releases)
- **Issues:** [Issue tracker](https://gitlab.com/privacy-and-activism/cryptosync-app/-/issues)

## Features

- Sync bookmarks between Chromium-based browsers (Manifest V3) and Firefox, and access them on Android.
- End-to-end encryption; no account and no personal data required.
- Sync through the preset service `api.cryptosync.org`, your own server or another one you trust.
- Works with your browser's native bookmarks (bookmarks bar, bookmark manager).
- Search, edit and share bookmarks; add descriptions and tags; automatic page metadata.
- Back up and restore your data.
- No telemetry, no analytics.

## Platforms

| Platform | Package | Notes |
| --- | --- | --- |
| Chrome, Edge, Brave and other Chromium browsers | `cryptosync_<version>_chromium.zip` | Manifest V3 |
| Firefox 140 or later | `cryptosync_<version>_firefox.xpi` | Manifest V2 |
| Android | `cryptosync_<version>_android.apk` | Cordova |

## Getting started

1. **Choose a sync service.** Official builds are preset to `https://api.cryptosync.org`, so you can start right away. To run your own, set up [cryptosync-api](https://gitlab.com/privacy-and-activism/cryptosync-api) (Docker Compose, a few minutes) or use a service run by someone you trust. Services compatible with the xBrowserSync API work as well.
2. **Install the extension.**
   - Chromium: download the `.zip` from the releases, unzip it, open `chrome://extensions`, enable *Developer mode* and choose *Load unpacked*.
   - Firefox: install the `.xpi` (it has to be signed by Mozilla for release versions of Firefox).
3. **Connect.** Open CryptoSync, change the service URL if you use another service, choose a strong encryption password and click *Sync*. Keep your password safe: it cannot be recovered.
4. **Other devices.** In the settings of a synced browser, click your sync ID to show a QR code. Scan it with the Android app, or enter the sync ID and password in another browser.

## Permissions

| Permission | Why |
| --- | --- |
| Bookmarks | Read and update your bookmarks to sync them. |
| Storage, unlimited storage | Keep settings, sync state and the local cache. |
| Alarms | Check for remote changes periodically. |
| Notifications | Tell you when a sync fails or an update is available. |
| Downloads | Save backups to a file. |
| Tabs, active tab | Read the title and description of the current page when you add a bookmark. |
| Scripting, offscreen (Chromium only) | Read page metadata and run the sync engine in the background under Manifest V3. |
| **Optional:** access to all websites | Lets CryptoSync add metadata (title, description, tags) to bookmarks you create with the browser's own *Bookmark this page* button. Without it, CryptoSync can only read metadata of the current tab when you use the extension itself. You can grant or revoke it at any time in the settings. |

Nothing is sent anywhere except your encrypted bookmarks to the sync service you configured. In Firefox this is declared as the `bookmarksInfo` data collection permission.

## Disable other sync tools

Do not run CryptoSync together with another bookmark sync (such as the browser's own sync) – both would apply changes and you can end up with duplicated or damaged bookmarks. Before you enable CryptoSync, turn off bookmark sync in your browser:

- **Chrome:** Settings → *You and Google* → *Sync and Google services* → *Manage what you sync* → turn off *Bookmarks*.
- **Edge:** Settings → *Profiles* → *Sync* → turn off *Favorites*.
- **Brave:** Settings → *Sync* → *Manage your synced devices* → turn off *Bookmarks*.
- **Firefox:** Settings → *Sync* → *Change* → untick *Bookmarks*.

Menu names differ slightly between browser versions.

## FAQ

**Can the operator of the sync service read my bookmarks?**
No. Bookmarks are compressed and encrypted in the extension before they are sent. The service stores the ciphertext, the sync ID, the client version and timestamps. To limit how many new syncs one client can create per day, it also logs the IP address of each new sync; this log is cleared daily (`dailyNewSyncsLimit`, see the API documentation).

**What happens if I forget my password?**
Your data cannot be decrypted without it – there is no recovery. Take regular backups (Settings → Back up).

**Does CryptoSync work with existing xBrowserSync servers and backups?**
Yes. CryptoSync speaks the xBrowserSync API (v1.1.9 and later) and reads xBrowserSync backup files.

**Where do I set a default service for my users?**
Official builds use `https://api.cryptosync.org`. Build with `CRYPTOSYNC_DEFAULT_SERVICE_URL=https://your.server` to change it, or with `CRYPTOSYNC_DEFAULT_SERVICE_URL=` (empty) to ask users for their service URL on first start (see [Building](#building)). Users can switch services at any time in the settings.

**Does CryptoSync collect any data?**
No. The telemetry of the original project has been removed completely. The only network requests go to your sync service and, if *Check for updates* is enabled, to the GitLab releases API of this project.

## Building

Requirements: Node.js 22.12 or later.

```bash
npm ci
npm run build:chromium        # or build:firefox, build:android
npm run package:chromium      # creates dist/cryptosync_<version>_chromium.zip
```

Development builds and watch mode: `npm run build:chromium:dev`, `npm run watch:chromium` (same for `firefox` and `android`).

Builds use `https://api.cryptosync.org` as the default sync service. To ship a build with another one (or none, with an empty value):

```bash
CRYPTOSYNC_DEFAULT_SERVICE_URL=https://sync.example.org npm run package:chromium
```

Load the build in Chromium via `chrome://extensions` → *Load unpacked* → `build/chromium`, or in Firefox with [web-ext](https://github.com/mozilla/web-ext): `cd build/firefox && web-ext run`.

### Android

Follow the [Cordova Android setup guide](https://cordova.apache.org/docs/en/latest/guide/platforms/android/), then:

```bash
npm install -g cordova@11.0.0
cd res/android && cordova prepare && cd ../..
npm run build:android
```

Release APKs are signed with your own key: put your keystore at `res/android/cryptosync.keystore` (it is ignored by Git), then run

```bash
SIGNING_ALIAS=… SIGNING_PASSWORD=… SIGNING_STORE_PASSWORD=… npm run package:android
```

### Releasing

1. Set the new version in `package.json` (the Android version code is derived from it) and add a `## CryptoSync vX.Y.Z` section at the top of `CHANGELOG.md`.
2. Commit, then tag and push:

   ```bash
   git tag -a vX.Y.Z -m "CryptoSync X.Y.Z"
   git push origin main vX.Y.Z
   ```

The tag pipeline builds the packages, uploads them to the project's Package Registry (kept permanently) and creates the GitLab release with the CHANGELOG section (`release` job, `scripts/gitlab-release.py`). It fails if the tag does not match `package.json`. Stable download links to the newest release:

- `https://gitlab.com/privacy-and-activism/cryptosync-app/-/releases/permalink/latest/downloads/cryptosync_chromium.zip`
- `https://gitlab.com/privacy-and-activism/cryptosync-app/-/releases/permalink/latest/downloads/cryptosync_firefox.xpi`
- `https://gitlab.com/privacy-and-activism/cryptosync-app/-/releases/permalink/latest/downloads/cryptosync_android.apk`

#### Android release signing

The `package:android` job signs the APK with your own key. Create it once and keep a backup – updates of the installed app must be signed with the same key:

```bash
keytool -genkeypair -v -keystore cryptosync.keystore -alias cryptosync \
  -keyalg RSA -keysize 4096 -validity 10000
```

Then add these CI/CD variables under Settings → CI/CD → Variables, all **protected** (release tags `v*` and `main` must be protected):

| Variable | Type | Value |
|---|---|---|
| `ANDROID_KEYSTORE` | File | the keystore, base64-encoded: `base64 -i cryptosync.keystore \| pbcopy` (macOS) or `base64 -w0 cryptosync.keystore` (Linux), then paste |
| `SIGNING_ALIAS` | Variable | key alias, e.g. `cryptosync` |
| `SIGNING_STORE_PASSWORD` | Variable, masked | keystore password |
| `SIGNING_PASSWORD` | Variable, masked | key password (with a PKCS12 keystore the same as the store password) |

On `main` the job can be started manually to test the build without a release.

### Website

The project website lives in `website/` (English and German, no cookies or trackers). CI builds it into a container image (`website:image` job) that runs behind Cloudflare Tunnel. See [website/README.md](website/README.md).

### Icons

All icons (extension, toolbar status icons, Android launcher and splash, store icon) are generated from one definition:

```bash
python3 res/branding/generate-icons.py   # requires rsvg-convert (librsvg)
```

### Quality checks

```bash
npm run typecheck
npm run lint
npm test
```

## Changes from xBrowserSync

CryptoSync is based on [xBrowserSync app](https://github.com/xbrowsersync/app) (last upstream commit March 2026). Modified by Torsten Albrecht, December 2026:

- **Renamed** to CryptoSync with a new icon; new extension, add-on and Android app IDs.
- **Chromium extension migrated to Manifest V3** (service worker + offscreen document), so it runs in current Chrome, Edge and Brave again.
- **Telemetry removed** completely, as well as donation links and the update check against the upstream project.
- **Own default service:** official builds use `https://api.cryptosync.org`. It can be changed in the settings or at build time.
- **Dependencies updated** to current versions (TypeScript 6, Jest 30, ESLint 10, webpack-cli 7, marked 18, zxcvbn-ts 4 and more), Node.js 22.
- Links point to this project's repository; GitLab CI instead of GitHub Actions; upstream signing key and store graphics removed.
- Fixes: password strength check after the zxcvbn-ts update, font preloading.

The full history of the original project is preserved in this repository.

## License

[GPL-3.0](LICENSE.md). CryptoSync is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License version 3. The original xBrowserSync code is © the xBrowserSync contributors; changes since the fork are © Torsten Albrecht. CryptoSync is not affiliated with or endorsed by the xBrowserSync project.
