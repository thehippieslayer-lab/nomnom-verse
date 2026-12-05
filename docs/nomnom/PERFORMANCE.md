# Performance and resources

Owner, 2026-12-04: "Test for memory leaks and using too many resources. This needs to run on almost any computer."

## Results (2026-12-04)

Measured on the production build, served as the desktop app serves it, in Chromium (the engine the desktop app runs
on). "Browser" is the memory of all the browser's processes, from the operating system.

| | Browser memory |
|---|---|
| An empty page (the browser's own cost) | 384 MB |
| Title screen | 459 MB |
| The table, at rest | 511 MB |
| The table during play, AI on both seats | about 770 MB (was about 1,270 MB, see below) |

- **No leaks.** Over 5 minutes of AI-against-AI play and a new match, the page's JavaScript memory stays between 9 and
  20 MB and falls back after each match; DOM nodes and event listeners rise and fall with the board and reset with a
  new match. The rules engine and AI alone: 9–10 MB after 30 whole games (23,000 actions), level throughout.
- **Idle:** the table uses under 1% of the CPU's time when nothing is happening (AI paused, a lesson waiting).
- **A weak computer** (CPU slowed 4×): the page stays responsive (a few main-thread tasks over 50 ms in each 20 s, the
  longest 77 ms; about 100 ms is where people notice), and matches keep moving: the AI thinks in a worker, off the page.
- **Graphics:** no blur filters; a handful of CSS animations, all stopped by Anim off or the system's "reduce motion".

## The fix: card images

The card faces are 1630×2220 PNGs (133 MB for 167); a browser holds each one decoded at about 14 MB, however small it
is drawn, so a board with 30 cards held about 400 MB of images. The owner's design (2026-12-04): the board and the hand
show only the card's illustration; the sidebar shows the whole face to read. `scripts/card-images.py` makes three sets
from the faces, kept in the repo:

| Set | Where | Size | In memory |
|---|---|---|---|
| `public/cards/art/` | board, hand, markers, Items, the chain | 400×317, the illustration | about 0.5 MB |
| `public/cards/sm/` | Sectors on the board, the card browser, the sandbox, choices | 320 wide, whole face | about 0.6 MB |
| `public/cards/face/` | the markers on the Sectors: each Champion's, Nomster's and Boss's face (`scripts/face-crops.py`, crops chosen by eye in `docs/nomnom/face-crops.json`) | 128 square | tiny |
| `public/cards/md/` | the sidebar (the card under the pointer or selected), the pop-up on a phone | 760 wide, whole face | about 3 MB |

The full PNG is opened only to read a card up close. `cardImage(card, size)` in `src/data/cards.ts` picks the copy.
Run the script again after a face is added or replaced (`python3 -I scripts/card-images.py`; `art` alone for only the
illustrations).

## Tools

```
npm run online:build && node scripts/soak.cjs [minutes] [path]   # the table over time: memory, DOM, listeners, long tasks; CPU=4 for a weak computer
node --expose-gc --experimental-strip-types scripts/soak-engine.ts [games] [stage]   # the engine and AI over many games: heap after GC
```

`/play?watch=1` lets the AI play both seats (watch the bots; the soak test uses it).

## Not done

- The desktop installer is about 250 MB (Electron itself about 100 MB; the full card PNGs 133 MB). Replacing the PNGs
  with a large WebP for reading up close would bring it near 130 MB.
- The desktop app itself (Electron on Windows) was not measured here; it runs the same engine as Chromium above, plus
  about 50–100 MB for Electron's own process.
