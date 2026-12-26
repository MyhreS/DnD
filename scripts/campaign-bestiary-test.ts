/** Run with bun scripts/campaign-bestiary-test.ts. All documents are synthetic. */
import assert from "node:assert/strict";
import { mock } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { previewGame } from "../src/dev/preview";
import { monsterRow, playerRow } from "../src/features/campaignDesk/battles/lib/battle";
import { duplicateName, examples, indexEnemies, tacticsLimit, visibleStats } from "../src/features/campaignDesk/bestiary/lib/enemies";
import { publicBattle } from "../src/features/campaignDesk/lib/publicBattle";
import { templateStats } from "../src/features/game/lib/enemies";
import { emptyEncounter } from "../src/features/play/lib/turnTimer";
import type { EnemyStats, EnemyTemplate } from "../src/types";

type Fields = Record<string, unknown>;
const records = new Map<string, Fields>();
let sequence = 0;
let failCopy = false;
const ref = (parent: { path: string }, ...parts: string[]) => {
  const id = parts.at(-1) ?? `e${++sequence}`;
  const path = [parent.path, ...(parts.length ? parts : [id])].filter(Boolean).join("/");
  return { path, id };
};
type Ref = ReturnType<typeof ref>;

function snapshot(col: Ref) {
  const docs = [...records].filter(([path]) => path.slice(0, path.lastIndexOf("/")) === col.path)
    .map(([path, data]) => ({ id: path.split("/").at(-1), data: () => structuredClone(data) }));
  return { docs };
}

const deleted = Symbol("deleteField");
mock.module("../src/lib/firebase", () => ({ db: { path: "" } }));
mock.module("firebase/firestore", () => ({
  collection: ref,
  doc: ref,
  serverTimestamp: () => 1000 + sequence,
  deleteField: () => deleted,
  onSnapshot: (col: Ref, callback: (result: ReturnType<typeof snapshot>) => void) => {
    callback(snapshot(col));
    return () => {};
  },
  addDoc: async (col: Ref, fields: Fields) => {
    const created = ref(col);
    records.set(created.path, structuredClone(fields));
    return created;
  },
  updateDoc: async (item: Ref, fields: Fields) => {
    assert.ok(records.has(item.path));
    const next: Fields = { ...records.get(item.path) };
    for (const [key, value] of Object.entries(fields)) {
      if (value === deleted) delete next[key];
      else next[key] = structuredClone(value);
    }
    records.set(item.path, next);
  },
  writeBatch: () => {
    const pending = new Map<string, Fields>();
    return {
      set: (item: Ref, fields: Fields) => pending.set(item.path, structuredClone(fields)),
      commit: async () => {
        if (failCopy) throw new Error("Synthetic batch failure");
        pending.forEach((fields, path) => records.set(path, fields));
      },
    };
  },
}));

const api = await import("../src/api/enemies");
const { useEnemyLibrary } = await import("../src/features/game/hooks/useEnemyLibrary");

// Mount without a browser or Firebase. Returned actions read the live store
// even after the component has unmounted, just as when changing campaign URLs.
function previewLibrary(uid: string | undefined, worldId?: string | null) {
  let library!: ReturnType<typeof useEnemyLibrary>;
  function Preview() {
    library = useEnemyLibrary(uid, true, worldId);
    return null;
  }
  renderToStaticMarkup(createElement(Preview));
  return library;
}

function read(world?: string | null, uid = "owner") {
  let templates: EnemyTemplate[] = [];
  let tactics: ReadonlyMap<string, string> = new Map();
  api.subscribeEnemyTemplates(uid, (items, privateText) => {
    templates = items;
    tactics = privateText;
  }, undefined, world)();
  return { templates, tactics };
}

const stats: EnemyStats = {
  name: "Sól’s Watch", maxHp: null, ac: null, initiative: -9,
  note: "Alarm bell", hideHp: false, hideStats: false,
};
const secret = "Underground escape route";
const namedPreview = previewLibrary("owner", "east");
assert.deepEqual(namedPreview.templates, [], "Named previews never seed personal enemies");
const personalPreview = previewLibrary("owner", "legacy");
assert.ok(personalPreview.templates.length > 0);
assert.deepEqual(personalPreview.templates, previewLibrary("owner").templates);
const previewEnemy = await namedPreview.create(stats, secret);
assert.ok(previewEnemy && !("tactics" in previewEnemy));
assert.equal(await previewLibrary("owner", "west").update(previewEnemy, stats), false);
assert.equal(await previewLibrary("other-owner", "east").update(previewEnemy, stats), false);
assert.equal(await previewLibrary("owner", "east").update(previewEnemy, stats), true);
const copiedPreview = await namedPreview.copy(personalPreview.templates.slice(0, 1), personalPreview.tactics);
assert.equal(copiedPreview?.length, 1);
assert.notEqual(copiedPreview?.[0], personalPreview.templates[0].id);
assert.equal(await personalPreview.copy([previewEnemy], new Map()), null);
assert.equal(await previewLibrary(undefined, "east").create(stats), null);
assert.equal(records.size, 0, "Preview changes stay in memory");

const personal = await api.createEnemyTemplate("owner", stats, undefined, secret);
assert.equal(records.get(`users/owner/enemies/${personal}`)?.tactics, secret);
await api.updateEnemyTemplate("owner", personal, { archived: true }, "legacy");
assert.deepEqual(read(), read("legacy"));
assert.deepEqual(read(), read(null));
assert.deepEqual(read("east").templates, [], "A new campaign starts empty");
assert.throws(() => read("bad/world"));
assert.throws(() => read("east", ""));

const toCopy = [{ stats, tactics: secret }, { stats: { ...stats, name: "Ash Crow", maxHp: 22 } }];
await assert.rejects(api.copyEnemyTemplates("owner", "legacy", toCopy), /saved campaign/);
await assert.rejects(api.updateEnemyTemplate("owner", "nested/path/item", stats, "east"), /Invalid enemy/);
assert.equal(read().templates.length, 1);
failCopy = true;
await assert.rejects(api.copyEnemyTemplates("owner", "east", toCopy));
assert.equal(read("east").templates.length, 0, "A failed copy is atomic");
failCopy = false;
const [id, other] = await api.copyEnemyTemplates("owner", "east", toCopy);
assert.notEqual(id, personal);
assert.notEqual(id, other);
const east = read("east");
assert.deepEqual(east.templates.map((item) => item.id), [other, id]);
assert.equal(east.templates[1].maxHp, null, "Unknown HP stays unknown");
assert.equal(east.templates[1].archived, false);
assert.deepEqual(templateStats(east.templates[1]), stats);
assert.equal(JSON.stringify(east.templates).includes(secret), false, "Battle templates must not carry DM tactics");
const monster = { ...monsterRow(templateStats(east.templates[1]), 1), id: "fighter", createdAt: 100 };
assert.equal(monster.damageTaken, 0);
assert.equal(monster.note, stats.note);
assert.equal(JSON.stringify(monster).includes(secret), false);
const publicRow = playerRow({ ...monster, ac: 15 });
assert.equal(publicRow.ac, 15);
assert.equal(publicRow.note, null, "Revealing AC never exposes the battle note");
assert.equal(JSON.stringify(publicRow).includes(secret), false);
const game = {
  ...previewGame(),
  combat: { ...emptyEncounter(), active: true, encounterId: 1, round: 2, turnId: monster.id },
};
const display = publicBattle(game, [{ ...monster, ac: 15, hideHp: true, tempHp: 12 }], []);
assert.deepEqual(display?.rows, [{
  id: monster.id, kind: "monster", name: stats.name, initiative: stats.initiative, ac: 15, conditions: [], defeated: false,
}], "Hiding HP keeps both notes and the damage tally off the session screen");
const tally = publicBattle(game, [{ ...monster, ac: 15, hideStats: true, damageTaken: 12 }], []);
assert.deepEqual(tally?.rows, [{
  id: monster.id, kind: "monster", name: stats.name, initiative: stats.initiative,
  health: { current: null, max: null, damage: 12, temp: 0 }, wound: "hurt", conditions: [], defeated: false,
}], "Hiding AC keeps AC and both notes off the session screen");
assert.equal(east.tactics.get(id), secret);
assert.equal(east.tactics.has(other), false);
assert.match(visibleStats(stats), /damage tally/);
assert.deepEqual(read("west").templates, []);
assert.deepEqual(read("east", "other-owner").templates, []);
const search = indexEnemies(east.templates, east.tactics);
assert.deepEqual(search("sols escape").map((enemy) => enemy.id), [id]);
assert.deepEqual(search("alarm crow").map((enemy) => enemy.id), [other]);
assert.deepEqual(search("missing"), []);
assert.deepEqual(search("  "), east.templates);
assert.deepEqual(indexEnemies(east.templates, new Map())("escape"), [], "Cleared tactics leave the search index");
assert.equal(duplicateName("Shade", [{ ...east.templates[0], name: "Shade (copy)" }]), "Shade (copy 2)");
const longCopy = duplicateName("a".repeat(72) + "🌙".repeat(4), []);
assert.ok(longCopy.length <= 80 && longCopy.endsWith(" (copy)") && longCopy.isWellFormed());

const path = `users/owner/worlds/east/enemies/${id}`;
const createdAt = records.get(path)?.createdAt;
records.set(path, { ...records.get(path), revealHp: false, revealStats: true });
await api.updateEnemyTemplate("owner", id, { name: "Altered", maxHp: 43 }, "east");
assert.ok(!("revealHp" in records.get(path)!) && !("revealStats" in records.get(path)!), "Edits drop legacy reveal flags");
await api.updateEnemyTemplate("owner", id, { archived: true }, "east");
assert.equal(read("east").tactics.get(id), secret, "Session edits and archiving preserve tactics");
assert.equal(read("east").templates.find((item) => item.id === id)?.archived, true);
assert.equal(records.get(path)?.createdAt, createdAt);
await api.updateEnemyTemplate("owner", id, { archived: false }, "east", null);
assert.equal(read("east").tactics.has(id), false, "An explicit clear removes tactics");
assert.equal(read("east").templates.find((item) => item.id === id)?.note, stats.note);
assert.equal(read().templates[0].archived, true);
assert.deepEqual(templateStats(read().templates[0]), stats, "The original personal entry was not changed");
for (const item of examples) {
  assert.ok(item.name.length <= 80 && item.note.length <= 240 && item.tactics.length <= tacticsLimit);
  assert.ok(item.maxHp > 0 && item.maxHp <= 9999 && item.ac >= 0 && item.ac <= 99);
}
console.log("campaign bestiary: ok");

import { profile, move } from "../src/features/campaignDesk/bestiary/lib/profile";
import { isMap } from "../src/features/campaignDesk/reference/model";
const reference = profile([
  "Group · General / Birds", "Insight  0", "Dive. Once per turn, add 2 damage.",
  "Level  2 · Initiative  +3 · Speed  15 ft.", "AC  14 · HP  4d6+10 (24) · Passive Perception  14",
  "STR 13 (+1)   DEX 16 (+3)   CON 12 (+1)   INT 4 (-3)   WIS 14 (+2)   CHA 8 (-1)",
  "Skills  Perception +4", "ACTIONS", "Peck. +5 to hit, 2d4+3 Piercing.", "TRAITS",
  "Defender. Stand guard.", "LOOT", "Private test clue.",
].join("\n"));
assert.equal(reference.attributes.length, 6);
assert.equal(reference.hp, "4d6+10 (24)");
assert.deepEqual(reference.rows.map(([section]) => section), ["TRAITS", "ACTIONS"]);
assert.equal(reference.rows[0][1].length, 2);
assert.equal(reference.references[0][1][0], "Private test clue.");
assert.equal(move(reference.rows[1][1][0]).title, "Peck");
assert.equal(profile("Freeform entry.").rows[0][1][0], "Freeform entry.");
assert.equal(isMap({ folder: "Maps · Library" }), true);
assert.equal(isMap({ folder: "Maps" }), true);
assert.equal(isMap({ folder: "Maple" }), false);

import { layout } from "../src/features/campaignDesk/board/layout";
const refSheet = profile("Group · NPCs / People\nSize  Small\nRUN AT THE TABLE\nWait.\nLOOT\nNone.\nSTORY\nA witness.\nDM USE\nAsk.");
assert.deepEqual(refSheet.metrics[0], ["Size","Small"]);
assert.deepEqual(refSheet.references.map(([k]) => k), ["TACTICS","LOOT","STORY","DM USE"]);
for (const [w,h] of [[1200,760],[390,780]]) {
  const tiles=Array.from({length:32},(_,i)=>String(i));
  for (const choice of [[],["0"],["0","1"],tiles]) {
    const rects=layout(tiles,choice,w,h);
    assert.equal(rects.size,tiles.length);
    const area=[...rects.values()].reduce((a,r)=>a+r.width*r.height,0);
    assert(Math.abs(area-w*h)<0.01);
    for(const r of rects.values())assert(r.left>=0 && r.top>=0 && r.left+r.width<=w+.001 && r.top+r.height<=h+.001);
    if(choice.length===2){
      const a=rects.get("0")!,b=rects.get("1")!,c=rects.get("2")!;
      assert.equal(a.width*b.height,b.width*a.height);
      assert(a.width*a.height>c.width*c.height);
    }
  }
}

const counted = profile("Group · General\nAction count  3\nACTIONS\nSwipe. Strike a target.");
assert.equal(counted.count,3);
assert.equal(counted.rows[0][1].length,1);

const creatureLayout = profile([
  "Group · General", "Level  3 · Speed  20 ft., fly 40 ft.", "Gear  Bell",
  "STR 10 (+0)   DEX 16 (+3)   CON 12 (+1)   INT 6 (-2)   WIS 10 (+0)   CHA 8 (-1)",
  "Saving throws  Dex (+5)", "Senses  blindsight 10 ft.", "Passive Perception  12",
  "TRAITS","Watch. Wait.","Unique · Ring. Chime.","BONUS ACTIONS","Utilize. Draw a weapon.",
  "REACTIONS","Parry. Deflect.","LEGENDARY ACTIONS","Move. Step."
].join("\n"));
assert.equal(creatureLayout.abilities[1].save,"+5");
assert.equal(creatureLayout.abilities[2].save,"+1");
assert.equal(creatureLayout.speed,"20 ft., fly 40 ft.");
assert.deepEqual(creatureLayout.info,[["Senses","blindsight 10 ft., Passive Perception 12"],["Gear","Bell"]]);
assert.deepEqual(creatureLayout.sections.map(([k])=>k),["UNIQUE TRAITS","TRAITS","REACTIONS","LEGENDARY ACTIONS"]);

import {combatText} from "../src/features/campaignDesk/bestiary/lib/combat";
assert.equal(combatText("Melee Attack. +6 to hit, reach 5 ft., one target. Hit: 8 (1d8+4) Cold damage."),"+6 Roll · 5 ft. Reach. Hit: 1d8+4 Cold damage.");
assert.equal(combatText("Each creature within 15 ft. makes a DC 14 DEX save. Fail: 2d6 Acid. Success: Half damage."),"DEX SAVE DC 14 · Each creature within 15 ft.\nFailure: 2d6 Acid\nSuccess: Half damage.");
assert.equal(combatText("Roll twice and choose a result."),"Roll twice and choose a result.");
assert.equal(combatText("Regain 2d8 + 4 Hit Points."),"Regain 2d8+4 Hit Points.");
