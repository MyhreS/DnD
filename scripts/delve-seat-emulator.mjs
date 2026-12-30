import assert from "node:assert/strict";

// Only called with the synthetic identities of the isolated workspace test.
export async function testDelveSeat({
  db,
  gm,
  player,
  admin,
  prefix,
  firestoreBase,
}) {
  assert.equal(prefix, "http://127.0.0.1:5001/demo-protected/europe-west1");
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8080");
  assert.equal(process.env.GCLOUD_PROJECT, "demo-protected");
  assert.equal(
    firestoreBase,
    "http://127.0.0.1:8080/v1/projects/demo-protected/databases/(default)/documents",
  );
  const gameId = "SyntheticDelveTest01",
    worldId = "SyntheticDelveTest02",
    characterId = "SyntheticDelveTest03";
  const table = worldId + "." + gm.uid;
  const seat = { uid: player.uid, characterId, role: "player", joinedAt: 123 };
  const ref = "delveShares/" + gameId + "/seats/" + player.uid;
  const game = db.doc("games/" + gameId);
  const membership = db.doc("campaignMembers/" + table + "." + player.uid);
  const session = db.doc("campaignTables/" + table);
  async function call(who, op, extra = {}, status = 200) {
    const response = await fetch(prefix + "/delveSeat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(who ? { Authorization: "Bearer " + who.idToken } : {}),
      },
      body: JSON.stringify({
        data: { gameId, characterId, target: player.uid, op, ...extra },
      }),
    });
    if (status === "race") return response.status;
    assert.equal(response.status, status, op + " status");
    return (await response.json()).result;
  }
  const view = {
    cells: [312, 313],
    grants: ["move"],
    conditions: ["Hidden condition"],
    note: "GM only",
    map: "Hidden room",
  };
  try {
    await game.set({
      status: "active",
      worldId,
      dmUid: gm.uid,
      participantRoster: [seat],
      seatUids: [player.uid, gm.uid],
    });
    await membership.set({ ...seat, worldId, dmUid: gm.uid });
    await session.set({ gameId, status: "active" });
    const { version } = await call(gm, "share", { view });
    const read = await call(player, "read");
    assert.deepEqual(read.view, {
      cells: [312, 313],
      grants: ["move"],
      conditions: [],
      note: "",
    });
    assert.equal(read.version, version);
    await call(null, "read", {}, 401);
    await call(admin, "read", {}, 403);
    await call(player, "read", { characterId: "DifferentHunter" }, 403);
    await call(player, "share", { view }, 403);
    await call(player, "revoke", {}, 403);
    await session.update({ status: "closed" });
    await call(player, "read", {}, 403);
    await session.update({ status: "active" });
    for (const user of [gm, admin, player]) {
      const response = await fetch(firestoreBase + "/" + ref, {
        headers: { Authorization: "Bearer " + user.idToken },
      });
      assert.equal(
        response.status,
        403,
        "Direct share reads must stay private",
      );
    }
    const move = { version, kind: "move", cell: 313 };
    await call(player, "request", { ...move, cell: 314 }, 403);
    const simultaneous = await Promise.all([
      call(player, "request", move, "race"),
      call(player, "request", move, "race"),
    ]);
    assert.deepEqual(
      simultaneous.sort(),
      [200, 403],
      "Only one request may win",
    );
    await call(player, "request", move, 403);
    assert.deepEqual((await call(gm, "check", { version })).request, {
      kind: "move",
      cell: 313,
    });
    await call(gm, "finish", { version });
    await call(player, "read", {}, 403);
    const next = await call(gm, "share", { view });
    await call(player, "request", move, 403);
    await call(gm, "finish", { version }, 403);
    assert.equal((await call(player, "read")).version, next.version);
    await game.update({ participantRoster: [{ ...seat, joinedAt: 456 }] });
    await call(player, "read", {}, 403);
    await call(gm, "share", { view });
    await db.doc(ref).update({ expires: 0 });
    await call(player, "read", {}, 403);
    await call(gm, "share", { view });
    await call(gm, "revoke");
    await call(player, "read", {}, 403);
    const world = db.doc("users/" + gm.uid + "/worlds/" + worldId);
    await world.set({ name: "Demo" });
    async function maps(user, data = {}) {
      const response = await fetch(prefix + "/campaignDelves", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + user.idToken,
        },
        body: JSON.stringify({ data: { owner: gm.uid, worldId, ...data } }),
      });
      return {
        status: response.status,
        result: (await response.json()).result,
      };
    }
    const job = (id, prior, n) => ({
      id,
      prior,
      payload: JSON.stringify({
        floor: { "0,0": "room" },
        seen: ["0,0"],
        pieces: [],
        n,
      }),
    });
    try {
      for (const user of [player, admin])
        assert.equal((await maps(user)).status, 403);
      const simultaneous = await Promise.all([
        maps(gm, job("a", 0, 1)),
        maps(gm, job("a", 0, 2)),
      ]);
      assert.deepEqual(simultaneous.map((r) => r.status).sort(), [200, 409]);
      const pair = [job("a", 1, 3), job("b", 0, 4)];
      for (let i = 0; i < 2; i++)
        assert.equal(
          (await maps(gm, { studio: 1, id: null, pair })).status,
          200,
        );
      assert.equal(
        (
          await maps(gm, {
            studio: 1,
            id: null,
            pair: [job("a", 2, 5), job("b", 0, 6)],
          })
        ).status,
        409,
      );
      const read = { studio: 1, id: null, list: true };
      const loaded = (await maps(gm, read)).result;
      const refA = world.collection("delves").doc("a");
      const backup = refA.collection("backups").doc("before-studio");
      const original = (await backup.get()).data();
      assert.equal(original.revision, 1);
      assert.ok([1, 2].includes(JSON.parse(original.payload).n));
      assert.equal((await maps(gm)).status, 400);
      assert.equal((await maps(gm, job("a", 2, 7))).status, 400);
      const stored = (await refA.get()).get("payload");
      assert.throws(() => JSON.parse(stored));
      const update = { ...job("a", 2, 8), studio: 1, id: null, mapId: "a" };
      assert.equal((await maps(gm, update)).status, 200);
      assert.equal((await maps(gm, update)).status, 409);
      assert.deepEqual((await backup.get()).data(), original);
      assert.equal(
        (await maps(gm, read)).result.find((r) => r.id === "a").payload,
        update.payload,
      );
      for (const j of pair)
        assert.deepEqual(
          loaded.find((r) => r.id === j.id),
          { id: j.id, payload: j.payload, revision: j.prior + 1 },
        );
      console.log(
        "Map isolation, concurrent saves, atomic transfer, retry and reload passed",
      );
    } finally {
      await Promise.all(
        ["a", "b"].map((id) =>
          db.recursiveDelete(world.collection("delves").doc(id)),
        ),
      );
      await world.delete();
    }

    console.log("Isolated online delve shares passed");
  } finally {
    await Promise.all(
      [game, membership, session, db.doc(ref)].map((r) => r.delete()),
    );
  }
}
