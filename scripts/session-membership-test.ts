/** Exercise the three independent session listeners in both handoff orders. */
import assert from "node:assert/strict";
import { mock } from "bun:test";
import type { Game } from "../src/types";

type Fields = Record<string, unknown>;
type Listener = (snap: { docs: { id: string; data: () => Fields }[] }) => void;
const watches = new Map<string, Listener>();
let stored: Fields | undefined;
let error: string | undefined;
mock.module("firebase/firestore", () => ({
  addDoc: assert.fail, setDoc: assert.fail, updateDoc: assert.fail, deleteDoc: assert.fail,
  getDocs: assert.fail, serverTimestamp: assert.fail,
  collection: (_: unknown, name: string) => name,
  doc: (_: unknown, id: string) => id,
  where: (key: string) => key,
  query: (_: unknown, key: string) => key,
  limit: () => 50,
  onSnapshot(key: string, callback: Listener) {
    watches.set(key, callback);
    return () => watches.delete(key);
  },
  getDocFromServer: async (id: string) => {
    assert.equal(id, "table");
    if (error) throw Object.assign(new Error(error), { code: error });
    return { data: () => stored };
  },
}));
mock.module("firebase/functions", () => ({ httpsCallable: () => () => {} }));
mock.module("../src/lib/firebase", () => ({ db: {}, functions: {} }));
const { hasSessionSeat, subscribeUserGames } = await import("../src/api/games");
const invitation = { dmUid: "host", invitedUids: ["hunter"], participantUids: [], worldId: "ferry" };
const member = { ...invitation, invitedUids: [], participantUids: ["hunter"] };
const send = (key: string, value?: Fields) =>
  watches.get(key)!({ docs: value ? [{ id: "table", data: () => value }] : [] });

for (const seatFirst of [true, false]) {
  let games: Game[] = [];
  const stop = subscribeUserGames("hunter", next => { games = next; });
  send("dmUid");
  send("participantUids");
  send("invitedUids", invitation);
  assert.deepEqual(games[0]?.invitedUids, ["hunter"]);
  stored = member;
  if (seatFirst) {
    send("participantUids", member);
    assert.deepEqual(games[0]?.participantUids, ["hunter"], "the old invitation cannot mask the new seat");
    send("invitedUids");
  } else {
    send("invitedUids");
    assert.equal(games.length, 0);
    assert(await hasSessionSeat("table", "hunter"), "a server-confirmed seat survives a temporary list gap");
    send("participantUids", member);
  }
  assert.equal(games.length, 1);
  assert.deepEqual(games[0].invitedUids, []);
  assert.deepEqual(games[0].participantUids, ["hunter"]);
  stop();
  assert.equal(watches.size, 0);
}

assert(await hasSessionSeat("table", "host", "ferry"));
assert(!await hasSessionSeat("table", "host", "elsewhere"));
assert(!await hasSessionSeat("table", "hunter", "ferry"));
assert(!await hasSessionSeat("table", "other"));
assert(!await hasSessionSeat("table/nested/row", "host"));
stored = invitation;
assert(!await hasSessionSeat("table", "hunter"));
stored = undefined;
assert(!await hasSessionSeat("table", "host"));
error = "permission-denied";
assert(!await hasSessionSeat("table", "hunter"));
error = "unavailable";
await assert.rejects(hasSessionSeat("table", "hunter"), /unavailable/);
console.log("Both session handoffs, reload, role, removal and offline checks passed.");
