// P3: the online server with two clients: lobby, join by code, hidden hands, turn order and legality checked.
//   node --experimental-strip-types server/online.test.ts
import assert from "node:assert/strict";
import { startServer, type ServerMsg } from "./online.ts";

const { port, close } = await startServer(0, "/nonexistent");
const url = `ws://127.0.0.1:${port}/ws`;

function client() {
  const ws = new WebSocket(url);
  const inbox: ServerMsg[] = [];
  const waiters: Array<() => void> = [];
  ws.onmessage = (e) => {
    inbox.push(JSON.parse(String(e.data)));
    waiters.splice(0).forEach((w) => w());
  };
  const open = new Promise((r) => (ws.onopen = r));
  async function next<T extends ServerMsg["t"]>(t: T, ok: (m: Extract<ServerMsg, { t: T }>) => boolean = () => true): Promise<Extract<ServerMsg, { t: T }>> {
    for (;;) {
      const i = inbox.findIndex((m) => m.t === t && ok(m as never));
      if (i >= 0) return inbox.splice(i, 1)[0] as never;
      await new Promise<void>((r) => waiters.push(r));
    }
  }
  return { ws, open, next, send: (m: object) => ws.send(JSON.stringify(m)), inbox };
}

const a = client();
const b = client();
const watcher = client();
await Promise.all([a.open, b.open, watcher.open]);

watcher.send({ t: "list" });
assert.deepEqual((await watcher.next("lobby")).rooms, []);

a.send({ t: "create", name: "Ana", open: true });
const ja = await a.next("joined");
assert.equal(ja.seat, 0);
assert.match(ja.code, /^[A-Z]{4}$/);
const listed = await watcher.next("lobby", (m) => m.rooms.length === 1);
assert.equal(listed.rooms[0]!.host, "Ana");

b.send({ t: "join", code: "ZZZZ", name: "Bo" });
assert.match((await b.next("error")).msg, /No table/);
b.send({ t: "join", code: ja.code.toLowerCase(), name: "Bo" });
const jb = await b.next("joined");
assert.equal(jb.seat, 1);
await watcher.next("lobby", (m) => m.rooms.length === 0);

let sa = await a.next("state");
let sb = await b.next("state");
// Each sees their own cards and not the other's hidden ones (at the start: the face-down Bosses).
const seen = (v: typeof sa.view, p: 0 | 1) => v.inst.filter((i) => i.owner === p && ["hand", "deck", "boss"].includes(i.loc));
assert.ok(seen(sa.view, 0).length && seen(sa.view, 0).every((i) => i.cardId !== "hidden"), "A sees A's own cards");
assert.ok(seen(sa.view, 1).length && seen(sa.view, 1).every((i) => i.cardId === "hidden"), "A does not see B's");
assert.ok(seen(sb.view, 1).every((i) => i.cardId !== "hidden"), "B sees B's own cards");
// Only one seat has moves.
assert.ok((sa.legal.length > 0) !== (sb.legal.length > 0), "exactly one seat decides");
const [mover, waiter, ms] = sa.legal.length ? [a, b, sa] : [b, a, sb];
// The waiting seat cannot act, and a made-up move is refused.
waiter.send({ t: "act", action: ms.legal[0] });
assert.match((await waiter.next("error")).msg, /not your move/);
mover.send({ t: "act", action: { type: "nonsense" } });
assert.match((await mover.next("error")).msg, /not legal/);
// A legal move goes through and both are told.
mover.send({ t: "act", action: ms.legal[0] });
sa = await a.next("state");
sb = await b.next("state");
assert.ok(sa.view && sb.view);

// Drop and come back to the seat.
b.ws.close();
await a.next("opponent", (m) => !m.online);
const b2 = client();
await b2.open;
b2.send({ t: "rejoin", code: jb.code, token: jb.token });
assert.equal((await b2.next("joined")).seat, 1);
const sb2 = await b2.next("state");
const sa2 = await a.next("state");
await a.next("opponent", (m) => m.online);
b2.send({ t: "rejoin", code: jb.code, token: "wrong" });
assert.match((await b2.next("error")).msg, /gone/);

// Play on: each client answers its own legal moves (a fixed pseudo-random pick), through the server only.
{
  const seats = [a, b2];
  let last = [sa2, sb2];
  let rnd = 7;
  let played = 0;
  let over = false;
  for (let n = 0; n < 400 && !over; n++) {
    const k = last.findIndex((m) => m.legal.length > 0);
    if (k < 0) {
      over = last.every((m) => m.view.winner !== null);
      assert.ok(over, `neither seat may act after ${played} moves, and nobody has won (phase ${last[0]!.view.phase})`);
      break;
    }
    const legal = last[k]!.legal;
    rnd = (rnd * 1103515245 + 12345) % 2 ** 31;
    seats[k]!.send({ t: "act", action: legal[rnd % legal.length] });
    last = [await seats[0]!.next("state"), await seats[1]!.next("state")];
    played++;
    for (const m of last) assert.ok(m.view.inst.filter((i) => i.owner !== m.seat && i.loc === "hand").every((i) => i.cardId === "hidden"), "the other hand stays hidden");
  }
  assert.ok(over || played === 400, `played ${played} moves`);
}

for (const c of [a, b2, watcher]) c.ws.close();
close();
console.log("online: lobby, join by code, hidden hands, turn and legality checks, rejoin: ok");
