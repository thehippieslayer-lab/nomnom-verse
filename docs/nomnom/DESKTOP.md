# The desktop app (Windows and Ubuntu)

NomNom Verse as a Windows program: an installer (`NomNom-Verse-Setup-<date>.exe`, labelled by when it was made, UTC, e.g. `2026-12-05_0041`) that puts the game on the PC,
with a Start-menu shortcut, and keeps itself up to date from this repository's GitHub Releases. The whole app updates,
the rules kernel with it.

## How it is built

| Piece | Where |
|---|---|
| The shell (window, menu, updater) | `electron/main.cjs`, `electron/serve.cjs` |
| The build of the app folder | `node scripts/desktop-build.mjs` (`npm run desktop`): the game as a single-page app (`NN_DESKTOP=1 vite build`), the shell bundled with its updater, `electron/app/package.json` with the version |
| The installer | `electron-builder.yml` (NSIS, one click, per user, no admin rights) |
| The Windows build and the Releases | `.github/workflows/desktop.yml`, on GitHub's Windows machines |
| The icon | `electron/build/icon.png` |

Inside the app the game is served from a private local address (127.0.0.1) and opens on the table. Links out of the
game open in the browser. Menu: Game (Play, Card sandbox, Rules), View (zoom, full screen), Help (Check for updates,
Install a patch…, Remove the patch, when this build was made and the patch in use).

## Updates

At launch, and from Help > Check for updates, the app reads the newest GitHub Release of this repository. If it is
newer than itself, it downloads it in the background (the window title shows the progress), then offers to restart into
it; "Later" installs it the next time the app closes.

The repository is private, so the app reads its Releases with a token baked into the build (owner's choice,
2026-12-03). Anyone who has the installer could dig the token out, so keep it as narrow as possible:

1. On github.com: your picture > Settings > Developer settings > Personal access tokens > **Fine-grained tokens** >
   Generate new token.
   - Repository access: **Only select repositories** > `nomnom-verse`.
   - Permissions > Repository permissions > **Contents: Read-only** (Metadata: Read-only comes with it). Nothing else.
   - Expiration: up to a year. When it expires, installed apps stop finding updates: make a new token, update the
     secret, and publish a version (installed apps then need that one installed by hand once).
2. In the repository: Settings > Secrets and variables > Actions > **New repository secret**, name `UPDATE_TOKEN`,
   value: the token. Never put it in the code, a file in the repository or a chat.

A build without the secret runs normally but cannot update (Help > Check for updates says so).

## Ubuntu (owner, 2026-12-05)

Every build also makes **NomNom-Verse-Ubuntu-<date>.deb** (`electron-builder.yml`, `linux` and `deb`; the `ubuntu` job
in `.github/workflows/desktop.yml`), for Ubuntu 22.04 and 24.04: install it from the App Center or with
`sudo apt install ./NomNom-Verse-Ubuntu-<date>.deb`. It is the same app: the same patches fit it, Online > Host a game
works the same (no firewall prompt), and its data is in `~/.config/NomNom Verse/`. Built and launched on Linux here
(the title screen draws); not yet tried on a real Ubuntu desktop.

## Patches (early builds)

Owner, 2026-12-05: "This is still an early build: make a patcher for updates that goes in the artifacts, labelled by
date created instead of build." Every change to `main` builds a **patch**: the game itself without the card pictures,
about 6 MB zipped (`scripts/desktop-patch.mjs`, `electron/patch.cjs`).

1. Actions > the newest **desktop** run on `main` > Artifacts > **NomNom-Verse-Patch-<date>** (kept 30 days).
2. In the app: Help > **Install a patch…**, pick the downloaded zip as it is. The app checks it and restarts into it;
   the window title shows the patch's date.
3. Help > **Remove the patch** goes back to the game the app was installed with.

The patch goes in the app's data folder (Windows: `%APPDATA%/NomNom Verse/patch`); the installed files are never
changed. The app's local server reads the patch first, then its own files (the card pictures).

A patch carries only the game. It says what it fits, as two hashes (`scripts/desktop-ids.mjs`): the **shell** (the
Electron side: `electron/main.cjs`, `preload.cjs`, `serve.cjs`, `patch.cjs`, and the Electron, updater and zip
versions) and the **card pictures**. When either has changed since the installer, the app refuses the patch and says to
install a full installer made on or after the patch's date. An installer newer than the patch replaces it.

Full installers (**NomNom-Verse-Setup-<date>**) are built on every change to `main` (beside its patch), for a pull
request that touches the desktop app, and from Actions > desktop > Run workflow. Where to find them: `DOWNLOAD.md`. The first installer with Install a patch… is the one built
2026-12-05; one installed before that has to be replaced once.

## Publishing a version

1. Merge the work into `main`.
2. Tag the commit with the next version and push the tag, for example `v0.1.1`:
   `git tag v0.1.1 && git push origin v0.1.1`.
3. The desktop workflow builds the installer on Windows and publishes the Release `v0.1.1` with
   the installer (named by its date), its `.blockmap` and `latest.yml`. Installed apps pick it up at their next launch.

Each version must be higher than the one before (`0.1.0`, `0.1.1`, `0.2.0`, ...). The tag sets the version; the
`version` in `package.json` is the one a build without a tag gets.

## First install

Download `NomNom-Verse-Setup-<date>.exe` from the Release (or, for a pull request, from the workflow run's
Artifacts) and run it. The installer is not code-signed, so Windows SmartScreen warns the first time: **More info >
Run anyway**. A code-signing certificate would remove the warning (later, if the game is distributed).

## Trying it without Windows

`npm run desktop:pack` builds and packs the app for the machine it runs on (a folder, no installer). On Linux,
`release/linux-unpacked/nomnom-verse` starts it.
