import assert from "node:assert/strict";
import { onlineDelve } from "./src/delveAccess";
const seat = {
  uid: "player",
  role: "player",
  characterId: "hero",
  joinedAt: 123,
};
const game = {
  status: "active",
  dmUid: "gm",
  worldId: "world",
  participantRoster: [seat],
  seatUids: ["player"],
};
type Row = Record<string, unknown>;
type Ref = { key: string };
const records = new Map<string, Row>([
  ["games/game", game],
  ["campaignTables/world.gm", { gameId: "game", status: "active" }],
  [
    "campaignMembers/world.gm.player",
    { ...seat, dmUid: "gm", worldId: "world" },
  ],
]);
function path(key: string) {
  return {
    key,
    collection: (name: string) => path(key + "/" + name),
    doc: (name: string) => path(key + "/" + name),
  };
}
function read(ref: { key: string }) {
  return {
    data: () => records.get(ref.key),
    get: (k: string) => records.get(ref.key)?.[k],
  };
}
const mock = {
  collection: path,
  runTransaction: (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      get: read,
      getAll: (...refs: Ref[]) => refs.map(read),
      set: (r: Ref, v: Row) => records.set(r.key, v),
      update: (r: Ref, v: Row) => Object.assign(records.get(r.key)!, v),
      delete: (r: Ref) => records.delete(r.key),
    }),
};
const run = (uid: string, op: string, args = {}) =>
  onlineDelve(
    uid,
    { gameId: "game", target: "player", characterId: "hero", op, ...args },
    mock as never,
  ) as Promise<Row>;
async function test() {
  const view = {
    cells: [312, 313],
    grants: ["ping"],
    note: "secret",
    conditions: ["private"],
    map: "private",
  };
  await assert.rejects(run("player", "share", { view }));
  const { version } = await run("gm", "share", { view });
  const result = await run("player", "read");
  assert.equal(result.request, null);
  assert.deepEqual(result.view, {
    grants: ["ping"],
    cells: [312, 313],
    note: "",
    conditions: [],
  });
  await assert.rejects(run("other", "read"));
  await assert.rejects(run("player", "read", { characterId: "other" }));
  const ping = { kind: "ping", cell: 313, version };
  await assert.rejects(run("player", "request", { ...ping, cell: 314 }));
  await assert.rejects(run("player", "request", { ...ping, kind: "move" }));
  await assert.rejects(run("player", "request", { ...ping, version: "old" }));
  await run("player", "request", ping);
  await assert.rejects(run("player", "request", ping));
  assert.deepEqual((await run("gm", "check", { version })).request, {
    kind: "ping",
    cell: 313,
  });
  await run("gm", "finish", { version });
  await assert.rejects(run("player", "read"));
  await run("gm", "share", { view });
  seat.joinedAt++;
  await assert.rejects(run("player", "read"));
  seat.joinedAt--;
  records.get("delveShares/game/seats/player")!.expires = 0;
  await assert.rejects(run("player", "read"));
  await run("gm", "share", { view });
  await run("gm", "revoke");
  await assert.rejects(run("player", "read"));
  for (const kind of ["move", "rotate"]) {
    const allowed = { ...view, grants: [kind, "inspect", "conditions"] };
    const issued = await run("gm", "share", { view: allowed });
    const req = { kind, cell: 313, version: issued.version };
    await assert.rejects(run("player", "request", { ...req, cell: 313.5 }));
    await assert.rejects(run("player", "request", { ...req, cell: 312 }));
    await run("player", "request", req);
    assert.deepEqual((await run("player", "read")).request, {
      kind,
      cell: 313,
    });
    await assert.rejects(run("player", "request", req));
    await assert.rejects(run("player", "finish", req));
    await assert.rejects(run("player", "check", req));
    await assert.rejects(run("player", "revoke"));
    game.status = "ended";
    await assert.rejects(run("player", "read"));
    game.status = "active";
    game.seatUids = ["gm"];
    await assert.rejects(run("player", "read"));
    game.seatUids = ["player"];
    const member = records.get("campaignMembers/world.gm.player")!;
    member.characterId = "elsewhere";
    await assert.rejects(run("player", "read"));
    member.characterId = "hero";
    const replacement = await run("gm", "share", { view });
    assert.equal((await run("player", "read")).request, null);
    await assert.rejects(run("gm", "finish", req));
    assert.equal(
      (await run("gm", "check", { version: replacement.version })).request,
      null,
    );
  }
  console.log("Private seat transaction checks passed");
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
