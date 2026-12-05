# Online play (P3)

Two people on two devices play one match. The rules engine runs on a server; each browser draws only its own seat's view and sends the actions its player chooses.

## How it works

- **`server/online.ts`**: one Node program. It serves the game's pages (the single-page build, as the desktop app uses) and the lobby and matches over a WebSocket at `/ws`. `GET /health` answers `ok`.
- **Authoritative kernel.** The server holds each match's whole state. A player's action is applied only if it is that seat's decision and it matches one of `Kernel.legal()` exactly. Each seat is sent `Kernel.view(state, seat)` (K12): the other hand, the deck order and the dice seed never leave the server.
- **Lobby.** A player opens a table, listed in the lobby or private. Either way it has a 4-letter code (no I or O), and a link `/online?join=CODE`. The second player to join starts the match. Each brings a deck: a share code from `/decks` that passes the deck check, or a starter.
- **Dropping out.** The browser keeps its seat token, and a reload or a dropped connection takes the seat back. The other player sees "FOE AWAY" meanwhile. A table nobody is at closes after 10 minutes (waiting) or an hour (a match). Matches live in the server's memory: restarting the server ends them.
- **The page.** `/online` (`src/routes/online.tsx`) has the lobby, the waiting room with the code, then the usual table (`Table` with a `remote` match from `useRemoteMatch`). Online, the table hides the AI level, Pause, Speed and Save, and New game becomes Lobby.
- **Which server.** The page connects to the site it came from (`wss://<host>/ws`), or to `VITE_NN_SERVER` if the build sets one, or to an address set under "Server: change" on the page (kept on that device). The desktop app has no server of its own, so it needs one of the last two.

## Run it

```
npm run online:build     # the pages, as a single-page app, into dist/client
npm run online           # http://localhost:8787/online   (PORT and WEB change the port and the pages folder)
```

Two browser windows (or two devices on the same network, at `http://<this computer's address>:8787/online`) can play each other.

Tests: `server/online.test.ts` (in `npm run kernel`) runs the server with two clients and a lobby watcher. It covers the lobby list, joining by code, wrong codes, hidden cards, out-of-turn and made-up actions, rejoining with the seat token, and 400 moves played through the server.

## Host from the desktop app (owner, 2026-12-05: "local host and hosting online play")

The desktop app runs the same server inside itself: **Online > Host a game**. It listens on port 8787 (another port
if that one is taken) on every address the computer has, shows those addresses, and opens the lobby on it.

- **Same wifi:** the other player opens the address the host's app shows (`http://192.168.x.x:8787`) in any browser,
  or in their own app: Online > Join a game, "change" the server, and type that address (`192.168.x.x` is enough).
- **Over the internet:** the host forwards TCP port 8787 on their router to their computer and shares their public
  address with the port. (Without that, players elsewhere cannot reach it; a hosted server, below, needs no router.)
- Windows asks once whether the app may use the network: allow it on private networks.
- **Online > Stop hosting**, or closing the app, ends it. The rules engine runs on the host's computer; each player
  is sent only their own view, as on any server.

## Put it online (S2, the owner's choice)

The `Dockerfile` builds the pages and runs the server on port 8787. Any host that runs a container and passes WebSockets through will do, for example Fly.io, Render or Railway, or a small VPS. One instance is enough: matches are in memory, so do not run several copies behind a load balancer.

```
docker build -t nomnom-online .
docker run -p 8787:8787 nomnom-online
```

The host must serve it over HTTPS so the page uses `wss://`. To point the desktop app at it, build the app with `VITE_NN_SERVER=wss://<address>/ws npm run desktop`.

Before it is public: the card art and text belong to Senpai Studio (ROADMAP S5).

## Not yet

- Accounts, ratings and matchmaking by skill: anyone with a name can open or join a table.
- Spectators, chat, and a time limit per turn: a player who walks away holds the match until the table closes.
- Saving online matches: the server could keep each match's start and actions (P2's record) for replays.
