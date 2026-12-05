# Download NomNom Verse for Windows and Ubuntu

Every change to `main` builds both files, named by when they were made (UTC, `2026-12-05_0813`):

| File | What it is | When to use it |
|---|---|---|
| **NomNom-Verse-Setup-<date>** | The full installer (about 290 MB) | A first install, or when the app says a patch needs a newer installer |
| **NomNom-Verse-Ubuntu-<date>** | The Ubuntu package (`.deb`, about 260 MB) | A first install on Ubuntu (22.04 or 24.04), or when a patch needs a newer one |
| **NomNom-Verse-Patch-<date>** | The game alone (about 6 MB) | An app already installed, Windows or Ubuntu: Help > Install a patch… and pick the zip as downloaded |

## Where

1. Open **[the desktop builds on main](https://github.com/thehippieslayer-lab/nomnom-verse/actions/workflows/desktop.yml?query=branch%3Amain)**
   (the repository's **Actions** tab, then **desktop** on the left).
2. Click the newest run at the top (a green tick).
3. Scroll to **Artifacts** at the bottom of the page: both files are there. GitHub delivers each as a zip.

- **Installer:** unzip it and run the `.exe`. Windows warns the first time ("Windows protected your PC"): **More info**,
  then **Run anyway** (the app is not code-signed).
- **Ubuntu:** unzip it, then double-click the `.deb` to install it with the App Center, or in a terminal:
  `sudo apt install ./NomNom-Verse-Ubuntu-<date>.deb`. NomNom Verse then appears among your apps. To remove it:
  `sudo apt remove nomnom-verse`. Its data (patches, AI logs) is in `~/.config/NomNom Verse/`.
- **Patch:** keep the zip as it is and open it from the app: **Help > Install a patch…**. The app restarts into it.

Builds are kept for 90 days (patches 30). A pull request that changes the desktop app also builds an installer, in
that pull request's own run.

Why not in the repository itself: GitHub refuses files over 100 MB, and the installer is about 290 MB. A page under
**Releases** would be easier still; publishing there is the owner's call (`docs/nomnom/DESKTOP.md`).
