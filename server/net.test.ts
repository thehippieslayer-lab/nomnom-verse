// Joining a hosted game by the address a person types (owner, 2026-12-05: local host and hosting online play).
import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeServer } from "../src/components/online/address.ts";

test("an address as typed becomes the server's WebSocket address", () => {
  assert.equal(normalizeServer("192.168.1.5"), "ws://192.168.1.5:8787/ws", "the desktop app hosts on 8787");
  assert.equal(normalizeServer("192.168.1.5:9000"), "ws://192.168.1.5:9000/ws");
  assert.equal(normalizeServer("http://192.168.1.5:8787"), "ws://192.168.1.5:8787/ws", "the address the host's app shows");
  assert.equal(normalizeServer("https://play.example.com"), "wss://play.example.com/ws");
  assert.equal(normalizeServer("wss://play.example.com/ws"), "wss://play.example.com/ws");
  assert.equal(normalizeServer("  "), "");
});
