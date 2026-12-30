import { setBlackout, restoreBlackout } from "../src/sessionScreen/blackout";
import assert from "node:assert/strict";
import {
  commitDraft,
  shape,
  studioMap,
  restoreGeometry,
  snapshot,
  reopen,
  transformObject,
  customObject,
} from "../src/features/campaignDesk/delves/blueprints";
import {
  axis,
  warp,
  compose,
} from "../src/features/campaignDesk/delves/vector";
import {
  obstructed,
  nearestDoor,
} from "../src/features/campaignDesk/delves/obstruction";
import { projection } from "../src/features/campaignDesk/delves/visible";
const empty = studioMap("Test");
const room = shape(
  empty,
  "Room",
  [
    [0, 0],
    [8, 8],
  ],
  "Ash",
  1,
  "open",
);
assert.equal(Object.keys(room.floor).length, 64);
assert.equal(Object.keys(empty.floor).length, 0);
const split = shape(
  room,
  "Wall",
  [
    [4, 0],
    [4, 8],
  ],
  "Ash",
  1,
  "closed",
);
const gate = shape(
  split,
  "Door",
  [
    [4, 2],
    [4, 4],
  ],
  "Ash",
  1,
  "closed",
);
assert.equal(nearestDoor(gate, [4.1, 2.1]), 0);
assert.equal(nearestDoor(gate, [4, 5]), -1);
assert.deepEqual(axis(gate.drawing!.leaves[0]).center, [4, 3]);
const left = { x: 2, y: 2 },
  right = { x: 6, y: 2 };
assert.equal(obstructed(gate, left, right), true);
gate.sites = [{ x: 2, y: 2, title: "Stove", notes: "", light: 30 }];
gate.dark = true;
gate.seen = ["2,2", "6,2"];
assert.equal(projection(gate).get("6,2"), 0);
const closed = structuredClone(gate);
gate.doors[0][3] = "open";
assert.equal(commitDraft(gate, closed, closed.doors).doors[0][3], "open");
assert.equal(obstructed(gate, left, right), false);
assert.equal(obstructed(gate, { x: 2, y: 6 }, { x: 6, y: 6 }), true);
assert.equal(projection(gate).get("6,2"), 3);
assert.equal(projection(gate).has("3,2"), false);
const extended = shape(
  gate,
  "Corridor",
  [
    [10, 4],
    [8, 4],
  ],
  "Moss",
  2,
  "open",
);
const restored = reopen(
  gate,
  JSON.parse(JSON.stringify(snapshot(gate, extended))),
);
assert.deepEqual(restored.floor, extended.floor);
const played = commitDraft(
  { ...gate, history: ["Explore"], seen: ["1,2"] },
  restored,
);
assert.deepEqual(played.history, ["Explore"]);
assert.deepEqual(played.seen, ["1,2"]);
assert.deepEqual(reopen(played, played.previous!).floor, gate.floor);
assert.throws(() => commitDraft(gate, empty));
const old = { ...gate, drawing: undefined };
assert.equal(restoreGeometry(old, gate).doors[0][3], "open");
assert.throws(() => restoreGeometry({ ...old, doors: [] }, gate));
const statue = customObject(0, "Statue", [1, 1], 1);
assert.deepEqual(
  transformObject(statue, 2, 1, 1, 0).matrix,
  [1, 0, 0, 1, 2.5, 1.5],
);
assert.deepEqual(
  warp(compose([1, 0, 0, 1, 36, -36], [0, 1, -1, 0, 0, 0]), 36)([72, 36]),
  [0, 1],
);
console.log(
  "Studio · geometry, illumination, door collision, history, restore and transforms passed",
);
import { focusZoom } from "../src/features/campaignDesk/delves/camera";
const view = { x: -7, y: 3, width: 70 };
const zoom = focusZoom(view, 0.4, 0.33, -0.1);
assert.ok(
  Math.abs(view.x + 0.33 * view.width - zoom.x - 0.33 * zoom.width) < 1e-6,
);
assert.ok(
  Math.abs(view.y - 0.1 * view.width - zoom.y + 0.1 * zoom.width) < 1e-6,
);

import {
  changeDoor,
  doorStates,
  passable,
} from "../src/features/campaignDesk/delves/doors";
import { openings } from "../src/features/campaignDesk/delves/obstruction";
const keyed = structuredClone(gate);
keyed.doors[0][4] = { key: "Example", pick: 16 };
const hidden = changeDoor(changeDoor(keyed.doors[0], "ordinary"), "secret");
assert.equal(hidden[4]?.underlying, "ordinary");
assert.equal(changeDoor(hidden, "closed")[4]?.secret, true);
assert.equal(openings(gate.drawing!)[0].covered, true);
for (const state of doorStates) {
  const candidate = { ...keyed, doors: [changeDoor(hidden, state)] };
  assert.equal(candidate.doors[0][4]?.pick, 16);
  assert.equal(projection(candidate).get("6,2"), passable(state) ? 3 : 0);
  assert.equal(obstructed(candidate, left, right), !passable(state));
  assert.equal(
    restoreGeometry({ ...candidate, drawing: undefined }, gate).doors[0][4]
      ?.key,
    "Example",
  );
}
const jamb = shape(
  shape(
    room,
    "Wall",
    [
      [4, 0],
      [4, 2],
    ],
    "Ash",
    1,
    "closed",
  ),
  "Wall",
  [
    [4, 4],
    [4, 8],
  ],
  "Ash",
  1,
  "closed",
);
const small = shape(
  jamb,
  "Door",
  [
    [4, 2.16],
    [4, 3.84],
  ],
  "Ash",
  1,
  "secret",
);
for (const y of [1.55, 3.45]) {
  assert.ok(obstructed(small, { x: 3, y }, { x: 4, y }));
}
console.log("Door states, secret seams, metadata and light passed");
import {
  rememberSight,
  shown,
} from "../src/features/campaignDesk/delves/visible";
import type { Piece, Plan } from "../src/features/campaignDesk/delves/model";
const scout: Piece = {
  ...left,
  id: "scout",
  name: "Scout",
  kind: "hunter",
  fuel: 3,
  light: "Torch",
  angle: 0,
  range: 10,
  fatigue: 0,
  condition: "",
};
const guard: Piece = {
  ...scout,
  ...right,
  kind: "enemy",
  light: "Unlit",
  id: "guard",
};
const run: Plan = {
  ...closed,
  sites: [],
  seen: [],
  pieces: [scout, guard],
  dynamic: true,
  dark: false,
};
const before = rememberSight(run);
assert.ok(!before.seen.includes("6,2"));
const after = rememberSight({ ...before, doors: gate.doors });
assert.ok(after.seen.includes("6,2"));
const memory = JSON.parse(JSON.stringify({ ...after, doors: closed.doors }));
assert.equal(projection(memory).get("6,2"), -1);
assert.deepEqual(
  shown(memory, projection(memory)).map((t) => t.id),
  ["scout"],
);
assert.equal(projection({ ...memory, dark: true }).get("6,2"), 0);
assert.equal(projection({ ...after, concealed: ["6,2"] }).has("6,2"), false);
assert.equal(projection({ ...after, viewer: "missing" }).get("6,2"), -1);
assert.equal(projection({ ...after, sightFeet: 5 }).get("6,2"), -1);
assert.equal(
  projection({
    ...after,
    dark: true,
    pieces: [{ ...scout, light: "Unlit" }, guard],
  }).get("6,2"),
  0,
);
assert.equal(
  projection({
    ...after,
    dark: true,
    pieces: [{ ...scout, light: "Bullseye", angle: 180 }, guard],
  }).get("6,2"),
  0,
);
console.log(
  "Dynamic discovery, memory, concealment, shared sight and blackout passed",
);
import { footprint } from "../src/features/campaignDesk/delves/fog";
assert.equal(footprint(run, "Circle", [left], 2).length, 5);
assert.equal(footprint(run, "Square", [left], 2).length, 9);
assert.equal(footprint(run, "Paint", [left, right], 1).length, 5);
assert.equal(
  footprint(run, "Corridor", [left, right, { x: 6, y: 6 }], 1).length,
  9,
);
assert.equal(
  footprint(run, "Polygon", [left, right, { x: 6, y: 6 }, { x: 2, y: 6 }], 1)
    .length,
  25,
);
assert.equal(footprint(run, "Polygon", [left, right], 1).length, 0);
console.log("Fog shapes and continuous strokes passed");
import { sightFan } from "../src/features/campaignDesk/delves/sight";
import { contains } from "../src/features/campaignDesk/delves/blueprints";
const closedView = sightFan(run, scout, 60);
assert.ok(!contains(closedView, [6.5, 2.5]));
const openView = sightFan(after, scout, 60);
assert.ok(contains(openView, [6.5, 2.5]));
assert.ok(!contains(openView, [5.5, 6.5]));
assert.ok(!contains(sightFan(after, scout, 60, 180, 60), [6.5, 2.5]));
assert.ok(contains(sightFan(after, scout, 60, 0, 60), [6.5, 2.5]));
assert.equal(
  projection({
    ...run,
    dark: true,
    pieces: [{ ...scout, light: "Lowered" }],
  }).get("2,2"),
  2,
);
console.log("Sight polygons, door shadows, cones and lowered hood passed");
function inspectSight(
  sense: Partial<Piece>,
  enemy: Partial<Piece> = {},
  source: Plan = after,
) {
  const trial = {
    ...source,
    dark: true,
    pieces: [
      { ...scout, light: "Unlit", ...sense },
      { ...guard, ...enemy },
    ],
  };
  const result = projection(trial);
  return [
    result.get("6,2") ?? 0,
    shown(trial, result).some((x) => x.id === guard.id),
  ];
}
assert.deepEqual(inspectSight({ darkvision: 20 }), [4, true]);
assert.deepEqual(inspectSight({ darkvision: 15 }), [0, false]);
assert.deepEqual(inspectSight({ darkvision: 20 }, { invisible: true }), [
  4,
  false,
]);
assert.deepEqual(inspectSight({ truesight: 20 }, { invisible: true }), [
  5,
  true,
]);
assert.deepEqual(inspectSight({ truesight: 20 }, { hidden: true }), [5, false]);
assert.deepEqual(inspectSight({ truesight: 20, blinded: true }), [0, false]);
assert.deepEqual(inspectSight({ blindsight: 20, condition: "Blinded" }), [
  6,
  true,
]);
assert.deepEqual(inspectSight({ blindsight: 20 }, {}, before), [0, false]);
assert.deepEqual(inspectSight({ truesight: 20 }, {}, before), [0, false]);
console.log("Special senses, invisibility and GM concealment passed");
import {
  occupied,
  location,
  travel,
  tokenMask,
} from "../src/features/campaignDesk/delves/tokens";
const big: Piece = { ...scout, id: "large", size: "Large", x: 1, y: 2 };
const clearRoom = { ...after, pieces: [] };
assert.equal(occupied(big).length, 4);
assert.equal(location(clearRoom, big, { x: 7, y: 6 }), undefined);
assert.equal(location({ ...clearRoom, pieces: [scout] }, big, big), undefined);
assert.ok(travel(clearRoom, big, { x: 5, y: 2 }, false));
assert.ok(
  !travel({ ...clearRoom, doors: closed.doors }, big, { x: 5, y: 2 }, false),
);
assert.ok(!travel(clearRoom, { ...big, size: "Huge" }, { x: 5, y: 2 }, false));
const tiny: Piece[] = [];
for (let i = 0; i < 4; i++) {
  const next = location(
    { ...clearRoom, pieces: tiny },
    { ...scout, size: "Tiny", id: String(i) },
    left,
  )!;
  assert.equal(next.slot, i);
  tiny.push(next);
}
assert.equal(
  location({ ...clearRoom, pieces: tiny }, { ...scout, size: "Tiny" }, left),
  undefined,
);
const partial = new Map([["2,3", 3]]);
assert.equal(shown({ ...clearRoom, pieces: [big] }, partial).length, 1);
assert.ok(tokenMask(big, partial)?.includes("100% 100% / 50% 50%"));
console.log(
  "Token placement, passage width, tiny slots and partial visibility passed",
);
import {
  closingOn,
  spawnHP,
  copyName,
} from "../src/features/campaignDesk/delves/tokens";
assert.equal(
  spawnHP("General / Beasts", "4d8 + 6 (24)", 24, () => 0),
  10,
);
assert.equal(
  spawnHP("General / Beasts", "4d8 + 6 (24)", 24, () => 0.999),
  38,
);
assert.equal(
  spawnHP("NPCs / Humans", "4d8 + 6 (24)", 24, () => 0),
  24,
);
assert.equal(
  copyName("Scout", [scout, { ...scout, name: "Scout 2" }]),
  "Scout 3",
);
const threshold = { ...clearRoom, pieces: [{ ...big, x: 3 }] };
assert.equal(
  closingOn(threshold, { ...threshold, doors: closed.doors })?.id,
  "large",
);
console.log("Door occupancy, rolled HP, fixed NPC HP and numbering passed");
import {
  lineupCurrent,
  battleResults,
  moveFormation,
  placement,
  restorePositions,
  saveFormation,
  deploy,
  lineup,
} from "../src/features/campaignDesk/delves/formations";
const pair = [0, 1].map((n): Piece => ({
  ...guard,
  x: n + 1,
  y: 2,
  id: "m" + n,
  name: "Wolf " + n,
  enemyId: "wolf",
  hp: 4 + n,
  maxHp: 8,
  battleLink: { game: "x", encounter: 1, row: "foo" },
}));
const scene = { ...clearRoom, pieces: pair };
const ids = pair.map((v) => v.id);
assert.equal(
  moveFormation({ ...scene, doors: closed.doors }, ids, 2, 0),
  undefined,
);
assert.deepEqual(
  pair.map((t) => t.x),
  [1, 2],
);
const shifted = moveFormation(scene, ids, 1, 0)!;
assert.deepEqual(
  shifted.map((t) => t.x),
  [2, 3],
);
shifted[1].hp = 1;
const undone = restorePositions(
  { ...scene, pieces: shifted },
  placement(pair, ids),
)!;
assert.equal(undone[1].hp, 1);
assert.deepEqual(
  undone.map((t) => t.x),
  [1, 2],
);
const savedPack = saveFormation("Pack", pair, "test");
let nonce = 10;
assert.equal(
  deploy(scene, savedPack, { x: 0, y: 2 }, () => String(++nonce)),
  undefined,
);
const more = deploy(scene, savedPack, { x: 5, y: 2 }, () => String(++nonce))!;
assert.equal(more.pieces.length, 4);
assert.ok(more.pieces.slice(2).every((v) => v.hidden && !v.battleLink));
assert.deepEqual(
  lineup(pair, "Pack").mapRows?.map((v) => v.hp),
  [4, 5],
);
assert.throws(() => lineup([scout], "Invalid"));
console.log(
  "Atomic group movement, undo, encounter placement and review passed",
);

const battleGame = { id: "x", combat: { encounterId: 1 } } as NonNullable<
  Parameters<typeof battleResults>[1]
>;
const wounded = {
  id: "foo",
  kind: "monster",
  enemyTemplateId: "wolf",
  encounterId: 1,
  currentHp: 0,
  maxHp: 8,
} as NonNullable<Parameters<typeof battleResults>[2]>[number];
const twins = [
  pair[0],
  { ...pair[1], battleLink: { game: "x", encounter: 1, row: "other" } },
];
const results = battleResults(twins, battleGame, [wounded]);
assert.equal(results[0].hp, 0);
assert.equal(results[1], twins[1]);
assert.equal(battleResults(results, battleGame, [wounded])[0], results[0]);
assert.equal(
  battleResults(twins, battleGame, [{ ...wounded, encounterId: 2 }])[0],
  twins[0],
);
assert.equal(
  battleResults(twins, battleGame, [{ ...wounded, enemyTemplateId: "bat" }])[0],
  twins[0],
);
assert.equal(
  battleResults(twins, { ...battleGame, id: "different" }, [wounded])[0],
  twins[0],
);
assert.throws(() => lineup(results, "Defeated"));
const missingLink = { ...twins[0], battleLink: undefined };
const reserveRow = {
  ...wounded,
  mapToken: JSON.stringify(["vault", missingLink.id]),
};
const repaired = battleResults(
  [missingLink, twins[1]],
  battleGame,
  [reserveRow],
  "vault",
);
assert.deepEqual(repaired[0].battleLink, twins[0].battleLink);
assert.equal(repaired[0].hp, 0);
assert.equal(repaired[1], twins[1]);
assert.equal(
  battleResults(repaired, battleGame, [reserveRow], "vault")[0],
  repaired[0],
);
assert.equal(
  battleResults(twins, battleGame, [reserveRow], "other")[0],
  twins[0],
);
assert.equal(
  battleResults(
    [missingLink],
    battleGame,
    [reserveRow, { ...reserveRow, id: "ambiguous" }],
    "vault",
  )[0],
  missingLink,
);
assert.equal(
  battleResults(
    [missingLink],
    battleGame,
    [{ ...reserveRow, encounterId: 3 }],
    "vault",
  )[0],
  missingLink,
);
console.log("Battle link recovery and cross-map isolation passed");
assert(
  lineupCurrent(
    twins,
    twins.map((v) => ({ ...v, x: v.x + 1 })),
  ),
);
assert(!lineupCurrent(twins, repaired));
assert(!lineupCurrent(twins, twins.slice(1)));
assert(!lineupCurrent(twins, undefined));

import {
  visibleRuler,
  healthBand,
  audienceDetails,
  audienceOrder,
  defaultLayers,
  playerPieces,
} from "../src/features/campaignDesk/delves/audience";
const spectatorGame = {
  ...battleGame,
  combat: {
    ...battleGame.combat!,
    active: true,
    turnId: "foo",
    turnOrder: ["foo", "other"],
  },
};
const actors = [
  { ...wounded, currentHp: 5, name: "Private villain", note: "Secret" },
  { ...wounded, id: "other", name: "Other secret" },
];
const stagePieces = twins.map((v) => ({
  ...v,
  hidden: false,
  invisible: false,
  condition: "",
}));
const viewOrder = (
  pieces: Piece[],
  cells = new Map([
    ["1,2", 1],
    ["2,2", 1],
  ]),
  x = 2,
) =>
  audienceOrder(
    { ...scene, pieces },
    "vault",
    { x, y: 2, width: 6 },
    cells,
    spectatorGame,
    actors,
  );
assert.deepEqual(viewOrder(stagePieces), [
  { piece: "m0", label: "Foe", active: true, number: 1 },
  { piece: "m1", label: "Foe", active: false, number: 2 },
]);
const justSecond = [{ piece: "m1", label: "Foe", active: false, number: 1 }];
assert.deepEqual(
  viewOrder([{ ...stagePieces[0], hidden: true }, stagePieces[1]]),
  justSecond,
);
assert.deepEqual(
  viewOrder([{ ...stagePieces[0], invisible: true }, stagePieces[1]]),
  justSecond,
);
assert.deepEqual(
  viewOrder(
    stagePieces,
    new Map([
      ["1,2", 0],
      ["2,2", 1],
    ]),
  ),
  justSecond,
);
assert.deepEqual(viewOrder(stagePieces, undefined, 5), justSecond);
assert.deepEqual(viewOrder(stagePieces, new Map()), []);
assert.deepEqual(viewOrder(stagePieces, undefined, 70), []);
console.log("Player initiative masking, camera and renumbering passed");
const pcRow = {
  ...actors[0],
  kind: "pc" as const,
  characterId: "hunter1",
  name: "Morgan",
};
const hunterScene = {
  ...scene,
  pieces: [
    { ...stagePieces[0], kind: "hunter" as const, hunterId: "hunter1" },
    stagePieces[1],
  ],
};
const audience = audienceOrder(
  hunterScene,
  "vault",
  { x: 2, y: 2, width: 8 },
  new Map([
    ["1,2", 1],
    ["2,2", 1],
  ]),
  spectatorGame,
  [actors[1], pcRow],
);
assert.deepEqual(
  audience.map((v) => v.label),
  ["Morgan", "Foe"],
);
assert.equal(audience[0].active, true);

import { MapWriter } from "../src/features/campaignDesk/delves/mapWriter";
{
  let offline = true,
    lost = false;
  const records = new Map<
    string,
    { id: string; payload: string; revision: number }
  >();
  let writes = 0;
  const events: string[] = [];
  const writer = new MapWriter({
    read: async () => [...records.values()],
    write: async ({ id, payload, prior }) => {
      if (offline) throw Error();
      if ((records.get(id)?.revision ?? 0) !== prior) throw Error();
      records.set(id, { id, payload, revision: prior + 1 });
      writes++;
      if (lost) {
        lost = false;
        throw Error();
      }
    },
    report: (message) => events.push(message),
  });
  const network = new EventTarget();
  const unwatch = writer.watchConnection(network);
  await writer.enqueue("a", "v1");
  assert.equal(writer.dirty, true);
  await writer.enqueue("a", "v2");
  await writer.enqueue("b", "other");
  offline = false;
  network.dispatchEvent(new Event("online"));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(writer.dirty, false);
  assert.equal(records.get("a")?.payload, "v2");
  assert.equal(records.get("b")?.payload, "other");
  lost = true;
  await writer.enqueue("a", "links");
  await writer.retry();
  assert.equal(writes, 3);
  lost = true;
  await writer.enqueue("a", "moving");
  await writer.enqueue("a", "moved");
  await writer.retry();
  assert.equal(records.get("a")?.revision, 4);
  records.set("a", { id: "a", payload: "remote", revision: 5 });
  await writer.enqueue("a", "private");
  await writer.retry();
  assert.equal(records.get("a")?.payload, "remote");
  const reports = events.length;
  network.dispatchEvent(new Event("focus"));
  network.dispatchEvent(new Event("pageshow"));
  assert.equal(events.length, reports);
  unwatch();
  assert.equal(writer.fork("a", "private"), false);
  assert.equal(writer.fork("copy", "private"), true);
  await Promise.resolve();
  assert.equal(records.get("copy")?.payload, "private");
  assert.equal(events.at(-1), "Saved");
  writer.dispose();
  await writer.enqueue("a", "ignore");
  assert.equal(records.get("a")?.payload, "remote");
  console.log(
    "Offline edits, lost acknowledgement, conflict recovery and disposal passed",
  );
}

import {
  fogRoom,
  rooms,
  roomCells,
  saveRoom,
  stateLine,
  type Room,
} from "../src/features/campaignDesk/delves/rooms";
{
  const labelled = {
    ...clearRoom,
    labels: [
      [1.5, 2.5, "12"],
      [3.5, 4.5, "12"],
    ] as typeof clearRoom.labels,
    sites: [{ x: 5, y: 5, title: "Vault", notes: "Private", journal: "vault" }],
  };
  const index = rooms(labelled);
  assert.equal(index.length, 3);
  assert.notEqual(index[0].id, index[1].id);
  assert.deepEqual(index[2].links, ["journal:vault"]);
  const chapter: Room = {
    ...index[0],
    name: "Hall",
    bounds: [1, 2, 2, 2],
    flags: ["Explored", "Looted"],
    links: ["journal:one", "enemy:two"],
  };
  const annotated = { ...labelled, roomBook: saveRoom(labelled, chapter) };
  assert.deepEqual(roomCells(annotated, chapter).sort(), ["1,2", "2,2"]);
  assert.deepEqual(fogRoom(annotated, 1, 2)?.sort(), ["1,2", "2,2"]);
  assert.equal(
    fogRoom(
      { ...annotated, roomBook: [chapter, { ...chapter, id: "duplicate" }] },
      1,
      2,
    ),
    null,
  );
  assert.equal(stateLine(chapter), "Explored · Looted");
  assert.equal(stateLine(index[1]), "Unexplored");
  assert.deepEqual(rooms(JSON.parse(JSON.stringify(annotated)))[0], chapter);
  assert.deepEqual(
    commitDraft(annotated, labelled).roomBook,
    annotated.roomBook,
  );
  assert.deepEqual(annotated.seen, labelled.seen);
  assert.deepEqual([...projection(annotated)], [...projection(labelled)]);
  assert.throws(() => saveRoom(annotated, { ...chapter, number: " " }));
  assert.throws(() =>
    saveRoom(annotated, { ...chapter, name: "x".repeat(800001) }),
  );
  console.log(
    "Room directory, linked IDs, revision persistence, boundaries and fog isolation passed",
  );
}

import {
  createFixture,
  mergeFixtures,
  assertFixtures,
  exposed,
  symbols,
} from "../src/features/campaignDesk/delves/fixtures";
{
  const actor = { ...scout, x: 1, y: 3, light: "Unlit" };
  const hidden = createFixture("Barricade", { x: 3, y: 3 });
  const obstacle = { ...hidden, hidden: false };
  const target = { x: 5, y: 3 };
  const table = {
    ...room,
    fixtures: [obstacle],
    pieces: [actor],
    dynamic: true,
    dark: false,
  };
  assertFixtures(table);
  assert.equal(Object.keys(symbols).length, 17);
  assert(!location(table, actor, obstacle));
  assert(!travel(table, actor, target, false));
  assert(!travel(table, { ...actor, size: "Large", y: 2 }, target, false));
  assert(!projection(table).get("5,3"));
  assert(!contains(sightFan(table, actor, 60), [5.5, 3.5]));
  assert(exposed(obstacle, projection(table)));
  assert(!exposed(hidden, projection(table)));
  assert(!exposed(obstacle, new Map([["3,3", 0]])));
  for (const change of [{ active: true }, { destroyed: true }]) {
    const open = { ...table, fixtures: [{ ...obstacle, ...change }] };
    assert(travel(open, actor, target, false));
    assert(projection(open).get("5,3"));
    assert(contains(sightFan(open, actor, 60), [5.5, 3.5]));
  }
  const light = { ...createFixture("Altar", { x: 2, y: 3 }), light: 15 };
  const dark = { ...table, dark: true, fixtures: [light] };
  assert(!projection(dark).get("2,3"));
  assert(
    projection({ ...dark, fixtures: [{ ...light, hidden: false }] }).get("2,3"),
  );
  assert(
    !projection({
      ...dark,
      fixtures: [{ ...light, hidden: false, destroyed: true }],
    }).get("2,3"),
  );
  assert.throws(() =>
    assertFixtures({ ...table, fixtures: [obstacle, obstacle] }),
  );
  assert.throws(() =>
    assertFixtures({ ...table, fixtures: [{ ...obstacle, x: 1 }] }),
  );
  const broken = { ...obstacle, destroyed: true };
  assert.deepEqual(mergeFixtures([obstacle], [obstacle], [broken]), [broken]);
  assert.throws(() => mergeFixtures([obstacle], [hidden], [broken]));
  assert.deepEqual(
    reopen(table, snapshot(table, { ...table, fixtures: [hidden] })).fixtures,
    [hidden],
  );
  assert.deepEqual(
    commitDraft({ ...table, fixtures: [broken] }, table, table.doors, [
      obstacle,
    ]).fixtures,
    [broken],
  );
  console.log(
    "Objects: blocking, concealment, lighting, destruction and draft conflict safety passed",
  );
}

import {
  routes,
  transferPlans,
} from "../src/features/campaignDesk/delves/passages";
{
  const link = {
    id: "link",
    title: "Lower",
    kind: "Stairs" as const,
    both: true,
    from: left,
    to: right,
    destination: "b",
  };
  const a = { ...run, viewer: scout.id, passages: [link] };
  const b = { ...run, pieces: [], dynamic: false, seen: ["2,2"] };
  const before = JSON.stringify([a, b]);
  const [src, dst] = transferPlans(a, b, link, [scout.id]);
  assert.equal(src.viewer, undefined);
  assert.deepEqual(src.pieces, [guard]);
  assert.equal(dst.pieces[0].fuel, 3);
  assert.equal(dst.pieces[0].x, right.x);
  assert.deepEqual(dst.seen, b.seen);
  const [reverse] = routes({ a: src, b: dst }, "b");
  assert.equal(reverse.destination, "a");
  assert.deepEqual(transferPlans(dst, src, reverse, [scout.id])[0].pieces, []);
  assert.throws(() => transferPlans(a, dst, link, [scout.id]), /already/);
  assert.throws(() => transferPlans(a, b, link, [guard.id]), /Hunters/);
  assert.throws(
    () =>
      transferPlans(
        a,
        {
          ...b,
          floor: {
            [right.x + "," + right.y]: run.floor[right.x + "," + right.y],
          },
          pieces: [guard],
        },
        link,
        [scout.id],
      ),
    /reachable/,
  );
  assert.equal(JSON.stringify([a, b]), before);
}

import { leavesWorld } from "../src/features/campaignDesk/delves/departure";
{
  const current = new URL(
    "https://example.org/play/dm?world=abc&session=first",
  );
  for (const [address, leaves] of [
    ["?world=abc&session=second", false],
    ["#notes", false],
    ["?world=xyz", true],
    ["/play/dm", true],
    ["/play", true],
    ["?world=abc&preview=admin.dm", true],
  ] as const)
    assert.equal(leavesWorld(current, new URL(address, current)), leaves);
}

import {
  hasDesigns,
  unsavedDesigns,
} from "../src/features/campaignDesk/delves/departure";
{
  const level = structuredClone(run);
  unsavedDesigns.add(level.drawing!);
  assert.equal(hasDesigns({ other: run }), false);
  assert.equal(hasDesigns({ other: run, level: { ...level } }), true);
  unsavedDesigns.delete(level.drawing!);
  assert.equal(hasDesigns({ level }), false);
}
import {
  anchor,
  propVisible,
  attachProp,
  adjustProp,
  detachProp,
  privateCopy,
} from "../src/features/campaignDesk/delves/propLinks";
{
  const prop = { ...customObject(0, "Art", [2.5, 2.5], 1), public: true };
  const base = {
    ...run,
    pieces: [],
    drawing: { ...run.drawing!, objects: [prop, prop] },
  };
  const cells = new Map([["2,2", 3]]);
  assert.equal(propVisible(base, prop, cells), true);
  const draft = attachProp(base, 0, "Chest");
  const item = draft.fixtures![0],
    art = draft.drawing!.objects[0];
  assert.equal(art.fixtureId, item.id);
  assert.throws(() => attachProp(draft, 1, "Chest"), /already/);
  assert.equal(propVisible(draft, art, cells), false);
  const live = commitDraft(
    base,
    reopen(base, snapshot(base, draft)),
    base.doors,
  );
  const revealed = {
    ...live,
    fixtures: [{ ...item, hidden: false, locked: true }],
  };
  assert.equal(propVisible(revealed, art, cells), true);
  assert.equal(propVisible(revealed, art, new Map([["2,2", 0]])), false);
  assert.equal(propVisible({ ...revealed, fixtures: [] }, art, cells), false);
  assert.equal(
    propVisible(
      { ...revealed, fixtures: [{ ...item, hidden: false, destroyed: true }] },
      art,
      cells,
    ),
    false,
  );
  const changed = adjustProp(revealed, 0, 1, 0, 1.5, Math.PI / 4, false);
  assert.deepEqual(anchor(changed.drawing!.objects[0]), { x: 3, y: 2 });
  assert.equal(changed.fixtures![0].x, 3);
  assert.equal(changed.fixtures![0].locked, true);
  assert.throws(() => adjustProp(changed, 0, -50, 0, 1, 0, false), /floor/);
  const copy = adjustProp(changed, 0, 1, 0, 1, 0, true);
  assert.equal(copy.fixtures!.length, 1);
  assert.equal(copy.drawing!.objects[2].fixtureId, undefined);
  assert.equal(privateCopy(prop).public, false);
  const detached = detachProp(changed, 0);
  assert.equal(detached.drawing!.objects[0].public, false);
  assert.equal(detached.fixtures![0].id, item.id);
  assert.equal(attachProp(detached, 0, "Crate").fixtures![0].kind, "Chest");
  console.log(
    "Linked prop visibility, movement, duplication and detachment passed",
  );
}
import {
  footprint as fixtureCells,
  rectangle,
  covers,
  blockedBy,
} from "../src/features/campaignDesk/delves/fixtures";
import { artFootprint } from "../src/features/campaignDesk/delves/propLinks";
{
  const desk = {
    ...createFixture("Barricade", { x: 3, y: 3 }),
    hidden: false,
    footprint: rectangle(3, 1),
  };
  const base = { ...room, pieces: [], fixtures: [desk] };
  const edge = { x: 2, y: 3 },
    start = { x: 2, y: 1 },
    end = { x: 2, y: 5 };
  const pit = { ...createFixture("Pit", edge), footprint: rectangle(1, 3) };
  const covered = { ...pit, active: true };
  assert.ok(blockedBy({ ...base, fixtures: [pit] }, start, end, "solid"));
  assert.ok(!blockedBy({ ...base, fixtures: [covered] }, start, end, "solid"));
  assert.ok(location({ ...base, fixtures: [covered] }, scout, edge));
  assert.throws(
    () =>
      assertFixtures({
        ...base,
        fixtures: [pit],
        pieces: [{ ...scout, ...edge }],
      }),
    /token/,
  );
  assert.equal(fixtureCells(desk).length, 3);
  assert.ok(covers(desk, edge));
  assertFixtures(base);
  assert.ok(!location(base, scout, edge));
  assert.ok(blockedBy(base, start, end, "opaque"));
  assert.ok(!blockedBy(base, start, edge, "opaque"));
  assert.ok(!travel(base, { ...scout, ...start }, end, false));
  assert.ok(exposed(desk, new Map([["2,3", 2]])));
  assert.ok(!exposed(desk, new Map([["2,3", 0]])));
  assert.throws(
    () => assertFixtures({ ...base, pieces: [{ ...scout, ...edge }] }),
    /token/,
  );
  assert.throws(
    () =>
      assertFixtures({ ...base, fixtures: [desk, createFixture("Pit", edge)] }),
    /separate/,
  );
  assert.ok(
    location(
      { ...base, fixtures: [{ ...desk, destroyed: true }] },
      scout,
      edge,
    ),
  );
  const art = {
    ...customObject(0, "desk", [3.5, 3.5], 1),
    matrix: [3, 0, 0, 1, 2, 3] as [
      number,
      number,
      number,
      number,
      number,
      number,
    ],
    fixtureId: desk.id,
  };
  assert.deepEqual(artFootprint(art), desk.footprint);
  const linked = {
    ...base,
    drawing: { ...room.drawing!, objects: [art] },
    fixtures: [{ ...desk, fitArt: true }],
  };
  const rotated = adjustProp(linked, 0, 0, 0, 1, Math.PI / 2, false);
  assert.deepEqual(rotated.fixtures![0].footprint, rectangle(1, 3));
  assert.throws(
    () => adjustProp(linked, 0, 0, -3, 1, Math.PI / 2, false),
    /floor/,
  );
  assert.equal(fixtureCells(linked.fixtures[0]).length, 3);
  assert.equal(propVisible(linked, art, new Map([["2,3", 2]])), true);
  console.log("Multi-square interaction, vision, placement and art fit passed");
}

import { outline } from "../src/features/campaignDesk/delves/silhouette";
{
  const actor = { ...scout, x: 1, y: 3 };
  const wall = {
    ...createFixture("Barricade", { x: 3, y: 3 }),
    hidden: false,
    footprint: rectangle(1, 5),
  };
  const p = {
    ...room,
    pieces: [actor],
    fixtures: [wall],
    dynamic: true,
    dark: true,
    seen: [],
  };
  assert.equal(
    outline({ ...wall, footprint: rectangle(12, 12) }, { x: -6, y: 3 }).length,
    4,
  );
  const fan = sightFan(p, actor, 60);
  for (const y of [1.1, 2, 2.9999, 3, 3.5, 4, 4.0001, 5.99])
    assert(!contains(fan, [5.5, y]));
  assert.ok((projection(p).get("3,3") ?? 0) > 0);
  assert.ok((projection(p).get("4,3") ?? 0) <= 0);
  const gap = { ...wall, footprint: wall.footprint.filter(([, y]) => y !== 1) };
  const opening = { ...p, fixtures: [gap] };
  assert.ok(contains(sightFan(opening, { x: 1, y: 4 }, 60), [5.5, 4.5]));
  assert.ok(!blockedBy(opening, { x: 1, y: 4 }, { x: 5, y: 4 }, "opaque"));
  assert.ok(
    contains(
      sightFan({ ...p, fixtures: [{ ...wall, hidden: true }] }, actor, 60),
      [5.5, 3.5],
    ),
  );
  assert.equal(outline(wall, actor).length, 4);
  console.log("Continuous barricade shadows and gaps passed");
}

import { areas, effects } from "../src/features/campaignDesk/delves/atmosphere";
{
  const frame = { x: 0, y: 0, width: 10 };
  const visible = new Map([
    ["2,2", 3],
    ["3,2", -1],
    ["4,2", 0],
    ["5,2", 3],
  ]);
  for (const effect of effects) {
    const p: Plan = {
      ...room,
      roomBook: [
        {
          id: "a",
          name: "test",
          number: "1",
          x: 2,
          y: 2,
          flags: [],
          notes: {},
          links: [],
          connections: [],
          bounds: [2, 2, 4, 2],
          effect,
        },
      ],
    };
    assert.deepEqual(areas(p, visible, true, frame)[0].tiles, [{ x: 2, y: 2 }]);
    assert.equal(areas(p, visible, false, frame)[0].tiles.length, 3);
    assert.deepEqual(areas(p, new Map(), true, frame), []);
    assert.deepEqual(areas(p, visible, true, { ...frame, x: 20 }), []);
  }
  console.log(
    "Room effects · GM scope, concealed and remembered cells, blackout and camera clipping passed",
  );
}

import {
  ambienceFor,
  events,
  quiet,
} from "../src/features/campaignDesk/delves/soundCues";
{
  const cues = Object.fromEntries(
    [
      "dungeon",
      "room:c",
      "object:crate",
      "encounter:pack",
      "enemy",
      "stretch",
      "door",
    ].map((id) => [id, { file: id, level: 60 }]),
  );
  const hunter = { ...scout, x: 1, y: 1 };
  const foe = { ...guard, x: 3, y: 2, formationId: "pack", hidden: true };
  const chest = {
    ...createFixture("Chest", { x: 3, y: 3 }),
    id: "crate",
    hidden: false,
  };
  const p: Plan = {
    ...room,
    dynamic: false,
    dark: false,
    away: "show",
    seen: Object.keys(room.floor),
    sounds: { ...quiet, cues },
    fixtures: [chest],
    pieces: [hunter, foe],
    roomBook: [
      {
        id: "c",
        number: "1",
        x: 1,
        y: 1,
        name: "",
        notes: {},
        links: [],
        flags: [],
        connections: [],
        bounds: [1, 1, 2, 2],
      },
    ],
  };
  assert.equal(ambienceFor(p, hunter.id), "room:c");
  assert.equal(
    ambienceFor({ ...p, pieces: [{ ...hunter, x: 6 }] }, hunter.id),
    "dungeon",
  );
  assert.deepEqual(events(p, { ...p, history: ["step"] }), ["stretch"]);
  assert.deepEqual(
    events(p, { ...p, fixtures: [{ ...chest, searched: true }] }),
    ["object:crate"],
  );
  assert.deepEqual(
    events(p, { ...p, fixtures: [{ ...chest, hidden: true, active: true }] }),
    [],
  );
  const reveal = { ...p, pieces: [hunter, { ...foe, hidden: false }] };
  assert.deepEqual(events(p, reveal), ["encounter:pack"]);
  assert.deepEqual(events(p, { ...reveal, concealed: ["3,2"] }), []);
  assert.deepEqual(
    events(reveal, { ...reveal, pieces: [...reveal.pieces] }),
    [],
  );
  assert.deepEqual(
    events(
      { ...p, doors: [[2, 2, true, "closed"]] },
      { ...p, doors: [[2, 2, true, "open"]] },
    ),
    ["door"],
  );
  assert.deepEqual(
    events(
      { ...p, doors: [[2, 2, true, "secret"]] },
      { ...p, doors: [[2, 2, true, "open"]] },
    ),
    [],
  );
  console.log(
    "Sound cue routing, visibility, discovery and suppression passed",
  );
}
import { objectLoops } from "../src/features/campaignDesk/delves/soundCues";
{
  const o = { ...createFixture("Lever", left), hidden: false };
  const id = "loop:" + o.id;
  const p: Plan = {
    ...room,
    fixtures: [o],
    seen: ["2,2"],
    away: "show",
    dark: false,
    dynamic: false,
    sounds: { ...quiet, cues: { [id]: { file: "audio", level: 40 } } },
  };
  assert.deepEqual(objectLoops(p), [id]);
  for (const next of [
    { ...p, concealed: ["2,2"] },
    { ...p, fixtures: [{ ...o, hidden: true }] },
    { ...p, fixtures: [{ ...o, destroyed: true }] },
    { ...p, seen: [] },
  ]) {
    assert.deepEqual(objectLoops(next), []);
  }
}

{
  const flags = new Map<string, string>();
  function popup(blocked = false) {
    const body = { inert: false };
    let masked = false;
    const doc = {
      body,
      documentElement: {
        toggleAttribute(key: string, active: boolean) {
          assert.equal(key, "data-blackout");
          masked = active;
        },
      },
      defaultView: {
        get sessionStorage() {
          if (blocked) throw new Error("Storage disabled");
          return {
            setItem: flags.set.bind(flags),
            removeItem: flags.delete.bind(flags),
            getItem: flags.get.bind(flags),
          };
        },
      },
    } as unknown as Document;
    restoreBlackout(doc);
    return {
      doc,
      check(active: boolean) {
        assert.equal(masked, active);
        assert.equal(body.inert, active);
      },
    };
  }
  const initial = popup();
  initial.check(false);
  setBlackout(initial.doc, true);
  const restored = popup();
  restored.check(true);
  setBlackout(restored.doc, false);
  popup().check(false);
  const restricted = popup(true);
  setBlackout(restricted.doc, true);
  restricted.check(true);
  setBlackout(restricted.doc, false);
  restricted.check(false);
}

{
  const example = {
    ...hunterScene,
    pieces: [
      { ...hunterScene.pieces[0], name: "Morgan" },
      { ...stagePieces[1], kind: "enemy" as const, name: "Secret" },
      { ...stagePieces[1], kind: "cone" as const, name: "Cone" },
      { ...stagePieces[1], kind: "light" as const, name: "Lamp" },
    ],
  };
  for (const hunters of [false, true])
    for (const enemies of [false, true])
      for (const effects of [false, true]) {
        const pieces = playerPieces(example, { hunters, enemies, effects });
        assert.deepEqual(
          pieces.map((t) => t.name),
          [
            hunters ? "Morgan" : "",
            enemies ? "Secret" : "",
            ...(effects ? ["Cone"] : []),
            "Lamp",
          ],
        );
      }
  assert.equal(playerPieces(example, defaultLayers)[1].name, "");
  assert.equal(example.pieces[1].name, "Secret");
}

{
  const lit = new Map([
    ["1,2", 1],
    ["2,2", 1],
    ["3,2", 1],
  ]);
  const line = [
    { x: 1, y: 2 },
    { x: 3, y: 2 },
  ] as [{ x: number; y: number }, { x: number; y: number }];
  assert(visibleRuler(line, lit));
  for (const shade of [0, -1])
    assert(!visibleRuler(line, new Map(lit).set("2,2", shade)));
  assert(!visibleRuler(line, new Map()));
  assert.deepEqual(
    [0, 5, 6, 10].map((n) => healthBand(n, 10)),
    ["Down", "Bloodied", "Wounded", "Unhurt"],
  );
  const layers = {
    ...defaultLayers,
    conditions: true,
    health: true,
    march: true,
  };
  const details = audienceDetails(
    {
      ...hunterScene,
      pieces: hunterScene.pieces.map((t) => ({
        ...t,
        condition: "Prone; Secret plan",
      })),
    },
    "vault",
    { x: 2, y: 2, width: 8 },
    lit,
    spectatorGame,
    [pcRow, { ...actors[1], hideHp: true, conditions: ["custom:Secret"] }],
    layers,
    new Map([["hunter1", "Wounded"]]),
  );
  assert.equal(details.length, 2);
  assert.equal(details[0].march, true);
  assert.match(details[0].status, /Wounded/);
  assert.equal(details[1].status, "Prone");
  assert(!JSON.stringify(details).includes("Secret"));
  assert.deepEqual(
    audienceDetails(
      hunterScene,
      "vault",
      { x: 2, y: 2, width: 8 },
      new Map(),
      spectatorGame,
      actors,
      layers,
    ),
    [],
  );
  console.log(
    "Player overlays · concealed HP, private text, marching order and fog passed",
  );
}

import {
  drawGroup,
  forgetGroup,
} from "../src/features/campaignDesk/delves/encounterTables";
import { step as advanceStretch } from "../src/features/campaignDesk/delves/model";
{
  const plan: Plan = {
    ...scene,
    history: [],
    formations: [
      { id: "a", name: "Patrol", members: [stagePieces[0]] },
      { id: "b", name: "Scout", members: [stagePieces[1]] },
    ],
    tables: { random: ["a", "b", "a"], wander: ["b"] },
    random: 2,
    wander: 2,
    chance: 6,
    odds: 5,
  };
  assert.equal(drawGroup(plan, "random", () => 0)?.id, "a");
  assert.equal(drawGroup(plan, "random", () => 0.5)?.id, "b");
  assert.equal(drawGroup(plan, "random", () => 0.999)?.id, "a");
  const first = advanceStretch(plan, false, () => 6);
  assert.equal(first.draws, undefined);
  const both = advanceStretch(
    first,
    false,
    () => 6,
    () => 0,
  );
  assert.equal(both.draws?.random?.name, "Patrol");
  assert.equal(both.draws?.wander?.name, "Scout");
  assert.equal(both.draws?.random?.stretch, 2);
  assert.equal(both.pieces.length, plan.pieces.length);
  assert.equal(advanceStretch(first, true, () => 1).draws, undefined);
  const removed = { ...both, ...forgetGroup(both, "b") };
  assert.deepEqual(removed.tables.random, ["a", "a"]);
  assert.equal(drawGroup(removed, "wander"), undefined);
  assert.equal(JSON.parse(JSON.stringify(removed)).draws.wander.name, "Scout");
  assert.equal(plan.tables?.random?.length, 3);
  console.log(
    "Encounter tables · weighted draws, two triggers, no automatic placement, cleanup and history passed",
  );
}

import { seatView } from "../src/features/campaignDesk/delves/seatView";
{
  const actor = {
    ...scout,
    x: 1,
    y: 2,
    kind: "hunter" as const,
    hunterId: "registered",
    hidden: false,
    name: "Secret identity",
    condition: "Prone; private instructions",
    light: "Unlit",
  };
  const test = {
    ...clearRoom,
    viewer: "",
    floor: { "1,2": "A", "2,2": "A", "3,2": "A" },
    pieces: [actor],
    doors: [],
    drawing: undefined,
    seen: ["1,2", "2,2"],
    concealed: [],
    dynamic: false,
    dark: false,
  };
  const result = seatView(
    test,
    "registered",
    ["conditions", "rotate"],
    "GM secret",
  )!;
  const tracked = {
    ...actor,
    walkFeet: 30,
    movement: { round: "private-round", token: actor.id, feet: 28 },
  };
  const request = seatView(
    { ...test, pieces: [tracked] },
    "registered",
    ["move"],
    "",
  )!;
  assert.deepEqual(
    request.view,
    seatView(test, "registered", ["move"], "")!.view,
  );
  assert.equal(budget(request.t, "private-round", 5).text, "3 ft. over");
  assert.equal(spent(request.t, "private-round"), 28);
  const moved = moveFormation(
    { ...test, pieces: [tracked] },
    [request.t.id],
    1,
    0,
  )!;
  assert.equal(
    spent(
      charge(moved, [request.t.id], "private-round", 5)[0],
      "private-round",
    ),
    33,
  );
  assert.deepEqual(result.view.cells, [312, 313]);
  assert(!result.view.grants.includes("rotate"));
  assert(result.view.conditions.includes("Prone"));
  assert(!/Secret|private|registered|GM/.test(JSON.stringify(result.view)));
  assert.equal(
    seatView({ ...test, pieces: [actor, actor] }, "registered", [], ""),
    undefined,
  );
  assert.equal(
    seatView({ ...test, concealed: ["1,2"] }, "registered", [], ""),
    undefined,
  );
  assert.deepEqual(
    seatView({ ...test, concealed: ["2,2"] }, "registered", [], "")?.view.cells,
    [312],
  );
  console.log(
    "Hunter snapshot · ownership, duplicate links, hidden and unrevealed cells, private text passed",
  );
}

{
  const divided = structuredClone(gate);
  divided.floor = Object.fromEntries(
    Array.from({ length: 8 }, (_, i) => [i + ",2", "0"]),
  );
  divided.labels = [[2.5, 2.5, "1"]];
  divided.sites = [];
  for (const state of ["secret", "open"] as const) {
    divided.doors[0][3] = state;
    assert.deepEqual(fogRoom(divided, 2, 2)?.sort(), [
      "0,2",
      "1,2",
      "2,2",
      "3,2",
    ]);
    assert(!fogRoom(divided, 6, 2)?.includes("2,2"));
    assert(!roomCells(divided, rooms(divided)[0]).includes("6,2"));
  }
}

import { roomDeployment } from "../src/features/campaignDesk/delves/formations";
{
  const group = saveFormation("Watch", pair, "watch");
  const small = {
    ...clearRoom,
    pieces: [],
    floor: { "1,2": "a", "2,2": "b" },
    formations: [group],
  };
  const first = roomDeployment(small, group, left, () => crypto.randomUUID())!;
  assert.equal(first.ids.length, 1);
  assert.deepEqual(first.reserves.watch, [1]);
  const restored = JSON.parse(
    JSON.stringify({
      ...small,
      pieces: first.pieces,
      reserves: first.reserves,
    }),
  );
  assert.equal(
    roomDeployment(restored, group, left, () => crypto.randomUUID()),
    undefined,
  );
  const second = roomDeployment(restored, group, { x: 1, y: 2 }, () =>
    crypto.randomUUID(),
  )!;
  assert.equal(second.pieces.length, 2);
  assert(second.pieces.every((t) => t.hidden));
  assert.deepEqual(
    second.pieces.map((t) => t.hp),
    [4, 5],
  );
  assert.deepEqual(second.reserves, {});
  assert.deepEqual(forgetGroup(restored, "watch").reserves, {});
  console.log(
    "Room deployment, occupied squares, reserve persistence and cleanup passed",
  );
}

{
  const group = saveFormation("Patrol", pair, "patrol");
  const small = {
    ...clearRoom,
    pieces: [],
    floor: { "1,2": "a", "2,2": "b" },
    formations: [group],
  };
  const first = roomDeployment(small, group, left, () => crypto.randomUUID())!;
  const payload = JSON.stringify({
    ...small,
    pieces: first.pieces,
    reserves: first.reserves,
  });
  let saved = "",
    attempts = 0;
  const queue = new MapWriter({
    read: async () =>
      saved ? [{ id: "patrol-map", revision: 1, payload: saved }] : [],
    write: async (job) => {
      attempts++;
      if (attempts === 1) throw Error("Offline");
      saved = job.payload;
      throw Error("Acknowledgement lost");
    },
    report: () => {},
  });
  await queue.enqueue("patrol-map", payload);
  assert(queue.dirty);
  await queue.retry();
  await queue.retry();
  assert(!queue.dirty);
  assert.equal(attempts, 2);
  const loaded = JSON.parse(saved);
  const last = roomDeployment(
    loaded,
    loaded.formations[0],
    { x: 1, y: 2 },
    () => crypto.randomUUID(),
  )!;
  assert.deepEqual(
    last.pieces.map((t) => t.hp),
    [4, 5],
  );
  assert.deepEqual(last.reserves, {});
  queue.dispose();
  console.log(
    "Reserve save recovery after offline write and lost acknowledgement passed",
  );
}

import {
  editedPlan,
  frameCells,
  frameToken,
} from "../src/features/campaignDesk/delves/framing";
{
  const camera = frameCells(["-8,-3", "-4,8"]);
  assert.deepEqual(camera, { x: -5.5, y: 3, width: 14 / 0.6 });
  assert.deepEqual(frameCells(["0,0"]), { x: 0.5, y: 0.5, width: 6 });
  assert.deepEqual(
    frameToken({ ...pair[0], x: 3, y: 8, size: "Large", squares: 2 }),
    { x: 4, y: 9, width: 12 },
  );
  const plan = { ...gate, seen: [], dynamic: true, concealed: ["1,1"] };
  const book = editedPlan(plan, {
    cameraBookmarks: [{ name: "Test room", camera }],
  });
  let record = "";
  const queue = new MapWriter({
    read: async () => [],
    write: async (job) => {
      record = job.payload;
    },
    report: () => {},
  });
  await queue.enqueue("floor", JSON.stringify(book));
  assert(!queue.dirty);
  queue.dispose();
  const restored = JSON.parse(record);
  assert.deepEqual(restored.cameraBookmarks, [{ name: "Test room", camera }]);
  assert.deepEqual(restored.seen, []);
  assert.deepEqual(restored.concealed, ["1,1"]);
  assert.deepEqual(editedPlan(restored, { cameraBookmarks: [] }).seen, []);
  console.log("Room framing and private camera bookmark round trip passed");
}

import {
  record as recordPlay,
  step as stepPlay,
  fogEdit,
  replayFog,
  replayMove,
} from "../src/features/campaignDesk/delves/playHistory";
{
  const initial = {
    ...scene,
    seen: ["1,2"],
    concealed: ["2,2"],
    dynamic: true,
  };
  const revealed = { ...initial, seen: ["1,2", "2,2"], concealed: [] };
  const delta = fogEdit(initial, revealed)!;
  const later = { ...revealed, seen: [...revealed.seen, "3,2"] };
  const back = { ...later, ...replayFog(later, delta, false) };
  assert.deepEqual(back.seen, ["1,2", "3,2"]);
  assert.deepEqual(back.concealed, ["2,2"]);
  const forward = replayFog(back, delta, true);
  assert.deepEqual(new Set(forward.seen), new Set(later.seen));
  assert.deepEqual(forward.concealed, []);
  assert.equal(fogEdit(initial, initial), undefined);
  const reset = fogEdit(initial, { seen: [], concealed: [], dynamic: false })!;
  assert.equal(replayFog(initial, reset, true).dynamic, false);
  assert.equal(replayFog(initial, reset, false).dynamic, true);
  const entry = {
    before: placement(pair, ids),
    after: placement(shifted, ids),
    dx: 1,
    dy: 0,
  };
  const reverted = replayMove({ ...scene, pieces: shifted }, entry, false)!;
  const redone = replayMove({ ...scene, pieces: reverted }, entry, true)!;
  assert.equal(redone[1].hp, 1);
  assert.deepEqual(
    redone.map((v) => v.x),
    [2, 3],
  );
  assert.equal(
    replayMove({ ...scene, pieces: shifted }, entry, true),
    undefined,
  );
  assert.equal(
    replayMove(
      { ...scene, pieces: [...reverted, { ...pair[0], id: "block", x: 3 }] },
      entry,
      true,
    ),
    undefined,
  );
  const h = recordPlay({ past: [1, 2], future: [] }, 3, 2);
  assert.deepEqual(stepPlay(stepPlay(h, false), true), h);
  assert.deepEqual(recordPlay(stepPlay(h, false), 4, 2), {
    past: [2, 4],
    future: [],
  });
  console.log(
    "Move and fog history, later discoveries, collisions and branching passed",
  );
}

{
  const floor = {
    ...clearRoom,
    pieces: [{ ...pair[0], kind: "hunter" as const, hidden: false }],
    dynamic: true,
    dark: false,
    seen: [],
    concealed: [],
  };
  assert(projection(floor).size > 0);
  const manual = editedPlan(floor, { dynamic: false, seen: [], concealed: [] });
  const toggle = fogEdit(floor, manual)!;
  const back = editedPlan(manual, replayFog(manual, toggle, false));
  assert.deepEqual(back.seen, []);
  assert.equal(back.dynamic, true);
  assert.deepEqual(editedPlan(back, replayFog(back, toggle, true)).seen, []);
  assert(editedPlan(back, { pieces: back.pieces }).seen.length > 0);
  console.log("Undoing a vision toggle does not record discoveries");
}

import {
  routePreview,
  traceRoute,
} from "../src/features/campaignDesk/delves/route";
{
  const runner = { ...pair[0], x: 2, y: 2 };
  const map = { ...gate, pieces: [runner], seen: [] };
  const path = [
    { x: 2, y: 2 },
    { x: 2, y: 3 },
    { x: 6, y: 3 },
  ];
  const preview = routePreview(map, [runner.id], path, false);
  assert.equal(preview.feet, 25);
  assert.deepEqual(preview.marks.pending, ["6,3"]);
  assert.deepEqual(map.seen, []);
  assert.equal(map.pieces[0].x, 2);
  const entry = {
    before: placement(map.pieces, [runner.id]),
    after: placement(preview.plan!.pieces, [runner.id]),
    legs: preview.legs,
    dx: 4,
    dy: 1,
  };
  const shut = { ...map, doors: closed.doors };
  assert.equal(traceRoute(shut, [runner.id], entry.legs).blocked, 2);
  assert.equal(replayMove(shut, entry, true), undefined);
  assert.equal(replayMove(map, entry, true)![0].x, 6);
  assert.equal(replayMove(preview.plan!, entry, false)![0].x, 2);
  const team = routePreview(
    scene,
    ids,
    [
      { x: 1, y: 2 },
      { x: 1, y: 3 },
      { x: 2, y: 3 },
    ],
    false,
  );
  assert.equal(team.marks.pending.length, 2);
  assert.equal(team.feet, 10);
  console.log(
    "Waypoints, unchanged preview, blocked redo and group routes passed",
  );
}

{
  const scout = {
    ...pair[0],
    kind: "hunter" as const,
    hidden: false,
    x: 1,
    y: 2,
  };
  const start = {
    ...clearRoom,
    pieces: [scout],
    dynamic: true,
    dark: false,
    seen: [],
    sightFeet: 5,
  };
  const ids = [scout.id],
    legs = [
      { x: 0, y: 2 },
      { x: 2, y: 0 },
    ];
  const draft = traceRoute(start, ids, legs);
  assert.deepEqual(draft.plan!.seen, []);
  const walked = traceRoute(start, ids, legs, false, true).plan!;
  const done = editedPlan(start, { pieces: walked.pieces, seen: walked.seen });
  assert(
    done.seen.includes("1,2") &&
      done.seen.includes("1,4") &&
      done.seen.includes("3,4"),
  );
  assert.deepEqual(editedPlan(done, { pieces: start.pieces }).seen, done.seen);
  console.log(
    "Committed routes retain starting sight, turns and destination through undo",
  );
}

import { findPath } from "../src/features/campaignDesk/delves/route";
{
  const lead = { ...pair[0], x: 2, y: 2 };
  const board = { ...gate, pieces: [lead] };
  const goal = { x: 6, y: 2 };
  const path = findPath(board, [lead.id], lead.id, goal)!;
  assert.equal(path.length, 4);
  assert.equal(
    findPath({ ...board, doors: closed.doors }, [lead.id], lead.id, goal),
    undefined,
  );
  const occupiedBoard = {
    ...board,
    pieces: [lead, { ...pair[1], x: 3, y: 2 }],
  };
  const detour = findPath(occupiedBoard, [lead.id], lead.id, goal)!;
  assert.equal(detour.length, 6);
  assert(!detour.some((c) => c.x === 3 && c.y === 2));
  assert.equal(
    routePreview(occupiedBoard, [lead.id], [lead, ...detour], false).feet,
    30,
  );
  const narrow = {
    ...board,
    drawing: undefined,
    doors: [],
    floor: { "2,2": "a", "3,2": "a", "4,2": "a", "2,3": "a", "4,3": "a" },
  };
  assert.equal(findPath(narrow, [lead.id], lead.id, { x: 4, y: 2 })?.length, 2);
  assert.equal(
    findPath(
      { ...narrow, pieces: [lead, { ...pair[1], x: 2, y: 3 }] },
      ids,
      lead.id,
      { x: 4, y: 2 },
    ),
    undefined,
  );
  assert.equal(
    findPath({ ...narrow, doors: closed.doors }, [lead.id], lead.id, {
      x: 4,
      y: 2,
    }),
    undefined,
  );
  assert.equal(
    findPath(
      { ...narrow, floor: { "2,2": "a", "3,3": "a" } },
      [lead.id],
      lead.id,
      { x: 3, y: 3 },
    ),
    undefined,
  );
  console.log(
    "Automatic paths, detours, occupied floors, doors and group clearance passed",
  );
}

import {
  marchStep,
  reorderHunters,
} from "../src/features/campaignDesk/delves/marching";
{
  const party = [3, 2, 1].map((x, i): Piece => ({
    ...pair[0],
    id: "march" + i,
    kind: "hunter",
    x,
    y: 2,
    size: "Medium",
    squares: 1,
  }));
  const ids = party.map((t) => t.id);
  const plan = {
    ...clearRoom,
    pieces: party,
    drawing: undefined,
    doors: [],
    floor: {
      "1,2": "a",
      "2,2": "a",
      "3,2": "a",
      "3,3": "a",
      "3,4": "a",
      "4,4": "a",
    },
  };
  const path = [
    { x: 3, y: 2 },
    { x: 3, y: 3 },
    { x: 3, y: 4 },
    { x: 4, y: 4 },
  ];
  const preview = routePreview(plan, ids, path, false, true);
  assert.deepEqual(preview.marks.pending, ["4,4", "3,4", "3,3"]);
  assert.equal(preview.feet, 15);
  assert.equal(marchStep(plan, ids, { x: -1, y: 0 }), undefined);
  const entry = {
    before: placement(party, ids),
    after: placement(preview.plan!.pieces, ids),
    legs: preview.legs,
    march: true,
    dx: 1,
    dy: 2,
  };
  assert.deepEqual(
    placement(replayMove(preview.plan!, entry, false)!, ids).map((t) => t.x),
    [3, 2, 1],
  );
  assert.deepEqual(placement(replayMove(plan, entry, true)!, ids), entry.after);
  assert(
    !replayMove({ ...plan, doors: [[2, 2, false, "closed"]] }, entry, true),
  );
  const reordered = reorderHunters(
    { ...plan, pieces: [party[0], pair[1], ...party.slice(1)] },
    ids[2],
    ids[0],
  )!;
  assert.deepEqual(
    reordered.map((t) => t.id),
    [ids[2], pair[1].id, ids[0], ids[1]],
  );
  assert(
    !marchStep({ ...plan, pieces: [party[0], party[2]] }, [ids[0], ids[2]], {
      x: 0,
      y: 1,
    }),
  );
  assert.equal(marchStep(plan, ids.slice(0, 2), { x: 0, y: 1 })![2], party[2]);
  console.log(
    "Single file turns, gaps, doors, subgroups, reordering and history passed",
  );
}

{
  const party = pair.map((t) => ({
    ...t,
    kind: "hunter" as const,
    hidden: false,
  }));
  const start = {
    ...clearRoom,
    pieces: party,
    dynamic: true,
    seen: [],
    dark: false,
  };
  assert(projection(start).size > 0);
  const ordered = reorderHunters(start, party[0].id, party[1].id)!;
  const next = editedPlan(start, { pieces: ordered });
  assert.deepEqual(next.seen, []);
  assert.equal(next.pieces[0].id, party[1].id);
  console.log("Marching order edits preserve exploration");
}

import {
  charge,
  budget,
  spent,
  walkSpeed,
  modeSpeed,
  setFeet,
  overrideFeet,
} from "../src/features/campaignDesk/delves/movement";
{
  assert.equal(walkSpeed("30 ft., climb 60 ft."), 30);
  assert.equal(walkSpeed("Fly 40 ft."), undefined);
  assert.equal(walkSpeed("Walk 0 ft."), 0);
  const team = pair.map((v, i) => ({ ...v, walkFeet: i ? 25 : 30 }));
  const first = charge(team, ids, "round1", 10);
  const next = charge(first, [ids[0]], "round1", 15);
  assert.equal(budget(next[0], "round1", 10).text, "5 ft. over");
  assert.equal(budget(next[1], "round1", 5).text, "10 ft. left");
  assert.equal(spent(next[0], "round2"), 0);
  assert.equal(spent({ ...next[0], id: "copy" }, "round1"), 0);
  assert.equal(spent(charge(next, ids, "round1", -10)[0], "round1"), 15);
  assert.equal(budget(next[0], "", 15).text, "15 ft. left");
  const setup = { ...clearRoom, pieces: team, dynamic: true, seen: [] };
  assert.deepEqual(
    editedPlan(setup, { pieces: team.map((t) => ({ ...t, walkFeet: 35 })) })
      .seen,
    [],
  );
  console.log(
    "Walking budgets, round resets, duplicates and speed metadata passed",
  );
}
{
  const a = { ...pair[0], x: 1, y: 2 },
    b = { ...pair[1], x: 1, y: 3 };
  const patch = shape(
    room,
    "Ground",
    [
      [2, 2],
      [5, 3],
    ],
    "Moss",
    1,
    "open",
  );
  const terrain = {
    ...shape(
      room,
      "Ground",
      [
        [2, 2],
        [5, 3],
      ],
      "Moss",
      1,
      "open",
      true,
    ),
    pieces: [a, b],
  };
  assert.deepEqual(patch.floor, room.floor);
  assert.throws(
    () =>
      shape(
        room,
        "Ground",
        [
          [7, 7],
          [9, 9],
        ],
        "Water",
        1,
        "open",
      ),
    /existing floors/,
  );
  const restored = reopen(
    room,
    JSON.parse(JSON.stringify(snapshot(room, terrain))),
  );
  assert.equal(
    traceRoute({ ...restored, pieces: [a, b] }, ids, [
      { x: 4, y: 0 },
    ]).costs.get(a.id),
    35,
  );
  const speed =
    "30 ft., climb 20 ft., swimming speed: 35 feet, fly 60 ft. (hover)";
  assert.equal(modeSpeed("Swim", speed), 35);
  assert.equal(modeSpeed("Climb", speed), 20);
  assert.equal(modeSpeed("Fly", speed), 60);
  assert.equal(modeSpeed("Fly", "Walk 30 ft."), undefined);
  const ground = charge([{ ...a, speed }], [a.id], "turn", 15)[0];
  const flyer: Piece = { ...ground, travelMode: "Fly" };
  assert.equal(budget(flyer, "turn", 20).remaining, 25);
  const swimmer = setFeet({ ...flyer, travelMode: "Swim" }, 45);
  assert.equal(overrideFeet(swimmer), 45);
  assert.equal(budget(setFeet(swimmer, undefined), "turn", 0).remaining, 20);
  assert.equal(
    budget({ ...swimmer, travelMode: "Climb" }, "turn", 0).remaining,
    5,
  );
  assert.equal(
    budget({ ...swimmer, travelMode: "Walk" }, "turn", 0).remaining,
    15,
  );
  assert.deepEqual(
    editedPlan(
      { ...terrain, pieces: [ground], seen: [] },
      { pieces: [swimmer] },
    ).seen,
    [],
  );
  const air = { ...terrain, pieces: [flyer] };
  assert.equal(findPath(air, [a.id], a.id, { x: 5, y: 2 })?.length, 4);
  assert.equal(traceRoute(air, [a.id], [{ x: 4, y: 0 }]).costs.get(a.id), 20);
  assert.equal(
    findPath({ ...split, pieces: [flyer] }, [a.id], a.id, { x: 5, y: 2 }),
    undefined,
  );
  console.log(
    "Special speeds, shared round cost, terrain and flight collision checks passed",
  );
  const straight = traceRoute(terrain, ids, [{ x: 4, y: 0 }]);
  assert.equal(straight.feet, 20);
  assert.equal(straight.costs.get(a.id), 35);
  assert.equal(straight.costs.get(b.id), 20);
  const paid = charge(straight.plan!.pieces, ids, "test", straight.costs);
  assert.deepEqual(
    paid.map((t) => spent(t, "test")),
    [35, 20],
  );
  assert.deepEqual(
    charge(paid, ids, "test", straight.costs, -1).map((t) => spent(t, "test")),
    [0, 0],
  );
  const solo = { ...terrain, pieces: [a] };
  const path = findPath(solo, [a.id], a.id, { x: 5, y: 2 })!;
  assert.equal(path.length, 6);
  assert.equal(
    routePreview(solo, [a.id], [a, ...path], false).costs.get(a.id),
    30,
  );
  assert.equal(
    findPath({ ...patch, pieces: [a] }, [a.id], a.id, { x: 5, y: 2 })!.length,
    4,
  );
  console.log(
    "Difficult terrain, individual costs, refunds and cheaper detours passed",
  );
}
import {
  groundLabel,
  crossingLabel,
} from "../src/features/campaignDesk/delves/terrain";
{
  const a = { ...pair[0], x: 1, y: 2 };
  const basin = shape(
    room,
    "Ground",
    [
      [2, 2],
      [5, 3],
    ],
    "Water",
    1,
    "open",
  );
  const bridge = shape(
    basin,
    "Ground",
    [
      [3, 2],
      [4, 3],
    ],
    "Timber",
    1,
    "open",
  );
  const design = {
    ...bridge,
    drawing: {
      ...bridge.drawing!,
      layers: bridge.drawing!.layers.map((l, i) =>
        i === 1
          ? { ...l, elevation: -10, depth: 8 }
          : i === 2
            ? { ...l, depth: 0 }
            : l,
      ),
    },
  };
  const live = {
    ...reopen(room, JSON.parse(JSON.stringify(snapshot(room, design)))),
    pieces: [a],
  };
  assert.equal(
    groundLabel(live, { ...a, x: 2 }),
    "Elevation -10 ft. · Water 8 ft. deep",
  );
  assert.equal(groundLabel(live, { ...a, x: 3 }), "Elevation -10 ft.");
  assert.equal(groundLabel(room, a), "");
  for (const legs of [
    [{ x: 4, y: 0 }],
    [
      { x: 2, y: 0 },
      { x: 2, y: 0 },
    ],
  ]) {
    const result = traceRoute(live, [a.id], legs);
    assert.equal(
      crossingLabel(result.profiles.get(a.id)),
      "Rise 10 ft. · Drop 10 ft. · Water up to 8 ft. deep",
    );
    assert.equal(result.costs.get(a.id), 20);
    assert.equal(result.plan?.seen, live.seen);
  }
  console.log(
    "Terrain elevation, dry overrides, depth, saved maps and multi-leg crossing summaries passed",
  );
}
import { seatGrid } from "../src/features/game/lib/seatGrid";
{
  assert.equal(seatGrid([312, 313, 314, 287]).side, 7);
  for (let i = 0; i < 625; i++) {
    const { side, indices } = seatGrid([312, i]);
    assert(indices.includes(i) && indices.includes(312));
    assert.equal(new Set(indices).size, side * side);
    assert(indices.every((k) => k >= 0 && k < 625));
    assert.equal(
      (indices.indexOf(i) % side) - (indices.indexOf(312) % side),
      (i % 25) - 12,
    );
  }
  assert.deepEqual(
    seatGrid([0, 624]).indices,
    Array.from({ length: 625 }, (_, i) => i),
  );
  console.log("Shared grid cropping preserves all 625 possible destinations");
}

{
  let attempts = 0;
  const network = new EventTarget();
  const writer = new MapWriter({
    read: async () => [],
    write: async () => {
      attempts++;
      if (attempts === 1) {
        network.dispatchEvent(new Event("online"));
        throw Error("previous request failed");
      }
    },
    report: () => {},
  });
  const stop = writer.watchConnection(network);
  await writer.enqueue("race", "latest");
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(attempts, 2);
  assert.equal(writer.dirty, false);
  stop();
  writer.dispose();
}

import {
  encodePlan,
  decodePlan,
} from "../src/features/campaignDesk/delves/planCodec";
const plainSave = JSON.stringify(room);
assert.deepEqual(decodePlan(plainSave), JSON.parse(plainSave));
const largeSave = {
  ...room,
  seen: ["1,1"],
  history: ["✓ Rest"],
  working: snapshot(room, room),
  previous: snapshot(room, room),
  drawing: {
    ...room.drawing!,
    images: ["x".repeat(420000)],
    sourceFloor: Object.fromEntries(
      Array.from({ length: 17000 }, (_, i) => [i + ",0", "original-floor"]),
    ),
  },
};
const encodedSave = encodePlan(largeSave);
assert(Buffer.byteLength(encodedSave) < 750000);
assert.deepEqual(
  decodePlan(encodedSave),
  JSON.parse(JSON.stringify(largeSave)),
);
const damaged = JSON.parse(encodedSave);
assert.deepEqual(damaged.seen, largeSave.seen);
damaged.designV1.length++;
assert.throws(() => decodePlan(JSON.stringify(damaged)));
damaged.designV1.length--;
damaged.designV1.data = damaged.designV1.data.slice(0, -8);
assert.throws(() => decodePlan(JSON.stringify(damaged)));

import { capture, stamp } from "../src/features/campaignDesk/delves/templates";
{
  const source = shape(
    room,
    "Door",
    [
      [3, 0],
      [4, 0],
    ],
    "Ash",
    1,
    "open",
  );
  const [x, y, h] = source.doors[0];
  source.fixtures = [
    {
      ...createFixture("Lever", { x: 2, y: 2 }),
      doorLink: [x, y, h],
      active: true,
      needle: "disarmed",
    },
    { ...createFixture("Chest", { x: 4, y: 4 }), looted: true, searched: true },
  ];
  source.drawing = {
    ...source.drawing!,
    images: ["test-image"],
    objects: [
      {
        image: 0,
        name: "Chest",
        group: "",
        matrix: [1, 0, 0, 1, 4, 4],
        width: 1,
        height: 1,
        fixtureId: source.fixtures[1].id,
      },
    ],
  };
  const saved = capture(
    { ...source, seen: ["2,2"], history: ["Explore"] },
    "Archive",
    [8, 8],
    [0, 0],
  );
  const draft = reopen(
    source,
    JSON.parse(JSON.stringify(snapshot(source, saved))),
  );
  const t = draft.drawing!.templates![0];
  const first = stamp(studioMap("B"), t, draft.drawing!.images, [10, 10]);
  const second = stamp(first, t, draft.drawing!.images, [20, 20]);
  assert.equal(second.drawing!.images.length, 1);
  assert.equal(second.drawing!.objects[1].fixtureId, second.fixtures![3].id);
  assert.equal(second.doors[0][3], "closed");
  assert.deepEqual(second.fixtures![2].doorLink, second.doors[1].slice(0, 3));
  assert.equal(new Set(second.fixtures!.map((f) => f.id)).size, 4);
  assert.equal(second.fixtures![2].needle, "armed");
  assert(!second.fixtures!.some((f) => f.active || f.looted || f.searched));
  assert.deepEqual(second.seen, []);
  assert.deepEqual(second.history, []);
  assert.throws(() => stamp(second, t, draft.drawing!.images, [10, 11]));
  assert.equal(second.doors.length, 2);
  console.log(
    "Cross-map room templates, independent fixtures, artwork and doors passed",
  );
}
{
  const decorated = structuredClone(room);
  const art = decorated.drawing!;
  art.images = ["floor", "wall"];
  Object.assign(art.layers[0], {
    floorTile: { image: 0, span: 2, name: "Ash" },
    wallTile: { image: 1, span: 0.5, name: "Brick" },
  });
  const saved = capture(decorated, "Hall", [0, 0], [8, 8]);
  const dest = studioMap("Lower");
  dest.drawing!.images = ["wall"];
  const next = stamp(dest, saved.drawing!.templates![0], art.images, [13, -7]);
  const copied = decodePlan(encodePlan(next)).drawing!;
  assert.deepEqual(copied.images, ["wall", "floor"]);
  assert.equal(copied.layers[0].floorTile!.image, 1);
  assert.equal(copied.layers[0].wallTile!.image, 0);
  assert.equal(copied.layers[0].wallTile!.span, 0.5);
  assert.deepEqual(copied.layers[0].rings[0][0][0], [13, -7]);
  assert.throws(() => stamp(dest, saved.drawing!.templates![0], [], [0, 0]));
}
import {
  catalogue,
  placeProp,
} from "../src/features/campaignDesk/delves/palette";
{
  const library = studioMap("Archive");
  library.drawing!.palette = [
    { name: "Chair", group: "Furniture", image: 0, width: 2, aspect: 0.75 },
  ];
  library.drawing!.images = ["art"];
  const [chair] = catalogue([library]);
  const placed = placeProp(studioMap("Cellar"), chair, [3, 4]);
  const twice = placeProp(placed, chair, [6, 4]);
  assert.equal(catalogue([twice, library]).length, 1);
  assert.equal(twice.drawing!.images.length, 1);
  assert.equal(twice.drawing!.objects[1].public, false);
  assert.deepEqual(twice.drawing!.objects[0].matrix, [2, 0, 0, 2, 2, 3.25]);
}

// Unknown saved light names must never illuminate fog or break the renderer.
for (const light of ["None", "constructor"]) {
  const scene = structuredClone(closed);
  scene.sites = [];
  scene.pieces = [
    {
      ...right,
      id: "unknown-light",
      kind: "light",
      name: "Legacy light",
      light,
      fuel: 5,
      angle: 0,
      range: 20,
      fatigue: 0,
      condition: "",
    },
  ];
  assert.equal(projection(scene).get("6,2"), 0);
}

import {step as tickPlan, undoStretch} from "../src/features/campaignDesk/delves/model";
import {unturn} from "../src/features/campaignDesk/delves/orientation";
const advancedPlan = {...gate,...tickPlan(gate,true)};
assert.deepEqual(undoStretch(advancedPlan)?.history,gate.history);
assert.deepEqual(unturn(4,3,1),[3,-4]);
assert.deepEqual(unturn(3,-4,3),[4,3]);
