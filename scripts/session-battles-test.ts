/** Run with bun scripts/session-battles-test.ts. In-memory fixtures only. */
import assert from "node:assert/strict";
import { mock } from "bun:test";
import { hasSavedBattle } from "../src/features/game/lib/combatPresentation";
import { emptyEncounter, normalizeEncounterState } from "../src/features/play/lib/turnTimer";
import { insertWave, BattleError, battleGroups, initiativeOrder, monsterRow, type BattleRequest } from "../src/features/campaignDesk/battles/lib/battle";
import type { Combatant, EncounterState, EnemyTemplate, Game, HunterCard } from "../src/types";

// An isolated document store exercises the real transaction callback, including
// aborts, retried reads, orphan projections and the read-before-write rule.
type Data = Record<string, unknown>;
let documents = new Map<string, Data>();
let sequence = 0;
let transactions = 0;
let failCommit = false;
let retryWithNewRow = false;
let preview = false;
const root = { path: "" };
const ref = (parent: { path: string }, ...parts: string[]) => {
  const path = [parent.path, ...(parts.length ? parts : [`id-${++sequence}`])].filter(Boolean).join("/");
  return { path, id: path.split("/").at(-1)! };
};
type Ref = ReturnType<typeof ref>;
function snapshot(ref: Ref, store = documents) {
  return { ref, id: ref.id, exists: () => store.has(ref.path), data: () => structuredClone(store.get(ref.path)) };
}
function list(collection: Ref) {
  const docs = [...documents.keys()].filter(path => path.slice(0, path.lastIndexOf("/")) === collection.path)
    .map(path => snapshot(ref(root, path)));
  return { docs };
}

const fakeFirestore = {
  collection: ref,
  doc: ref,
  serverTimestamp: () => 1800000000000 + sequence,
  onSnapshot: (collection: Ref, cb: (data: ReturnType<typeof list>) => void) => {
    assert(!preview, "a preview must not subscribe");
    cb(list(collection));
    return () => {};
  },
  getDocsFromServer: async (collection: Ref) => list(collection),
  async runTransaction<T>(_: unknown, fn: (transaction: unknown) => Promise<T>): Promise<T> {
    assert(!preview, "a preview must not write");
    transactions++;
    const pending = structuredClone(documents);
    let wrote = false;
    const result = await fn({
      get: async (r: Ref) => {
        assert(!wrote, "all transaction reads must precede writes");
        return snapshot(r, pending);
      },
      set: (r: Ref, fields: Data) => { wrote = true; pending.set(r.path, structuredClone(fields)); },
      update: (r: Ref, fields: Data) => {
        wrote = true;
        const row = pending.get(r.path)!;
        for (const [key, value] of Object.entries(fields)) {
          const [parent, child] = key.split(".");
          if (child) (row[parent] as Data)[child] = value;
          else row[key] = structuredClone(value);
        }
      },
      delete: (r: Ref) => { wrote = true; pending.delete(r.path); },
    });
    if (failCommit) throw new Error("offline");
    if (retryWithNewRow) {
      retryWithNewRow = false;
      documents.set("games/table/combatants/late", { ...monsterRow(enemy, 0), createdAt: 800 });
      return fakeFirestore.runTransaction(_, fn);
    }
    documents = pending;
    return result;
  },
};
mock.module("firebase/firestore", () => fakeFirestore);
mock.module("../src/lib/firebase", () => ({ db: root, functions: {} }));
mock.module("../src/dev/preview", () => ({ isPreviewActive: () => preview, previewCombatants: () => [] }));
const api = await import("../src/api/combat");
const { currentTurn, useCombatStore } = await import("../src/features/play/store/combatStore");
const { battleCommands } = await import("../src/features/campaignDesk/lib/battleCommands");

const enemy: EnemyTemplate = {
  id: "beast", name: "Moon Beast", archived: false, ac: 14, maxHp: 30, initiative: 30,
  note: "Secret weakness", hideHp: true, hideStats: false, createdAt: 40, updatedAt: 40,
};
const hound = { ...enemy, id: "hound", name: "Hound", initiative: 7, hideHp: false, hideStats: true };
const hunter = { characterId: "hunter", name: "Aster", dexMod: 2 };
const guest = { ...hunter, characterId: "guest", name: "Mira" };
const pc = (id: string) => ({ characterId: id });
const game = () => documents.get("games/table")!;
const combat = () => normalizeEncounterState(game().combat);
const rows = (publicView = false) => {
  let results: Combatant[] = [];
  api.subscribeCombatants("table", publicView, data => { results = data; })();
  return results;
};
const request = (mode: BattleRequest["mode"], enemies: EnemyTemplate[] = []): BattleRequest => ({
  mode, enemies, encounter: combat(), combatantIds: rows().filter(row => row.encounterId === combat().encounterId).map(row => row.id), pcs: [hunter, hunter, guest],
});
const collections = (name: string) => list(ref(root, "games/table", name)).docs;
const saved = (encounter: EncounterState) => ({ ...encounter, active: false });
const privateRow = {
  ...monsterRow({ ...enemy, enemyTemplateId: enemy.id }, 0), currentHp: 8, conditions: ["poisoned"],
  conditionSince: { poisoned: 1 }, createdAt: 10,
};
documents.set("games/table", {
  status: "active", campaignId: null, participantRoster: [pc("hunter"), pc("guest")],
  combat: { round: 1, timerPhase: "untimed" },
});
documents.set("games/staging", { status: "active", campaignId: null, participantRoster: [pc("hunter")], combat: emptyEncounter() });
await api.addCombatant("staging", monsterRow(enemy, 0));
let staged: Combatant[] = [];
api.subscribeCombatants("staging", false, value => { staged = value; })();
await api.patchCombatant("staging", staged[0], { name: "Unannounced adversary" });
const stagedView = () => list(ref(root, "games/staging/battleView")).docs.map(doc => doc.data());
assert.equal(stagedView().length, 0, "Private staging cannot be read by the party");
const stagedRequest: BattleRequest = {
  mode: "start", encounter: emptyEncounter(), combatantIds: staged.map(row => row.id), pcs: [hunter],
  enemies: [hound], opponents: [{ template: hound, targetId: "hunter" }, { template: hound, targetId: null, hidden: true }],
  quickEnemies: [{ name: "Shade", initiative: 15, maxHp: 23, ac: 16 }],
};
await assert.rejects(api.startBattle("staging", { ...stagedRequest, opponents: [{ template: hound, targetId: "absent" }] }), BattleError);
await api.startBattle("staging", stagedRequest);
assert.deepEqual(stagedView().map(row => row?.name).sort(), ["Aster", "Hound 1", "Hound 2", "Shade", "Unannounced adversary"]);
const shade = stagedView().find(row => row?.name === "Shade")!;
// The plan hid the second Hound's stats; the first keeps its public HP.
const [hound1, hound2] = ["Hound 1", "Hound 2"].map(name => stagedView().find(row => row?.name === name)!);
assert.equal(hound1.currentHp, 30);
assert.equal(hound1.ac, null, "The bestiary hid the Hound's AC");
assert.equal(hound2.currentHp, null);
assert.equal(hound2.maxHp, null);
assert.equal(hound2.hideHp, true);
// A battle-only enemy shows its HP and AC by default.
assert.equal(shade.currentHp, 23);
assert.equal(shade.maxHp, 23);
assert.equal(shade.ac, 16);
assert.equal(shade.initiative, 15);
const privateShade = list(ref(root, "games/staging/combatants")).docs.map(row => row.data()).find(row => row?.name === "Shade")!;
assert.equal(privateShade.currentHp, 23);
assert.equal(privateShade.enemyTemplateId, null);
api.subscribeCombatants("staging", false, value => { staged = value; })();
const opponent = staged.find(row => row.name === "Shade")!;
await api.patchCombatant("staging", opponent, { targetId: "hunter", note: "Hidden bell" });
assert.equal(documents.get("games/staging/combatants/" + opponent.id)?.targetId, "hunter");
assert.doesNotMatch(JSON.stringify(stagedView()), /targetId|Hidden bell/);
assert.doesNotMatch(JSON.stringify(stagedView()), /targetId|Secret weakness|enemyTemplateId|baseStats/);
const foes = list(ref(root, "games/staging/combatants")).docs.map(row => row.data()).filter(row => row?.enemyTemplateId === hound.id);
assert.deepEqual(foes.map(row => row?.targetId), ["hunter", null]);
documents.set("games/table/combatants/prepared", privateRow);
documents.set("games/table/battleView/prepared", { ...privateRow });
const first = request("start", [enemy, hound, hound, { ...enemy, id: "old", archived: true }]);
await api.startBattle("table", first);
assert.equal(rows().length, 4, "prepared enemies, chosen templates and Hunters enter once");
assert.equal(rows(true).length, 4);
assert.equal(combat().turnId, "prepared");
assert.equal(combat().round, 1);
assert.equal(rows()[0].currentHp, 8);
assert.equal(collections("battles").length, 0);
assert.equal(rows(true)[0].ac, 14);
assert.equal(rows(true)[0].currentHp, null);
for (const row of collections("battleView")) {
  assert.equal(row.data()?.note, null);
  assert(!("enemyTemplateId" in row.data()!) && !("baseStats" in row.data()!));
}
await assert.rejects(api.startBattle("table", first), BattleError);
const beforeDamage = rows()[0];
await api.patchCombatant("table", beforeDamage, { currentHp: 3, hideHp: false });
assert.equal(rows(true)[0].currentHp, 3);
await assert.rejects(api.patchCombatant("table", beforeDamage, { currentHp: 1 }), BattleError);
assert.equal(rows()[0].currentHp, 3);
await api.moveBattle("table", combat(), { ...combat(), round: 4 });
const beforeEnd = combat();
await api.moveBattle("table", combat(), saved(combat()));
await assert.rejects(api.addCombatant("table", monsterRow(hound, combat().encounterId)), BattleError);
await assert.rejects(api.patchCombatant("table", rows()[0], { currentHp: 30 }), BattleError);
const frozen = rows();
await api.startBattle("table", request("resume", [{ ...enemy, id: "extra" }]));
assert.deepEqual(rows(), frozen, "resume preserves HP, conditions, initiative and every row ID");
const resumed = combat();
assert.deepEqual(resumed, { ...beforeEnd, revision: 2 }, "resume retains round, turn and encounter");
await assert.rejects(api.moveBattle("table", beforeEnd, saved(beforeEnd)), BattleError,
  "a delayed End battle must not close a later resume at the same turn");
assert.equal(collections("battles").length, 0);
await api.moveBattle("table", combat(), saved(combat()));

documents.set("games/table/battleView/orphan", { name: "Unpaired old projection" });
const replacement = request("new", [enemy]);
const original = structuredClone(documents);
await assert.rejects(api.startBattle("table", { ...replacement, pcs: [hunter] }), BattleError);
await assert.rejects(api.startBattle("table", { ...replacement, mode: "start" }), BattleError);
failCommit = true;
await assert.rejects(api.startBattle("table", replacement), /offline/);
failCommit = false;
assert.deepEqual(documents, original, "a failed start cannot damage the previous battle");
retryWithNewRow = true;
await assert.rejects(api.startBattle("table", replacement), BattleError);
assert.equal(collections("battles").length, 0, "a concurrent roster change aborts the retry");
documents.delete("games/table/combatants/late");
await api.startBattle("table", replacement);
const current = rows();
const oldIds = new Set(frozen.map(c => c.id));
assert.equal(current.length, 3);
assert.equal(rows(true).length, 3);
assert.deepEqual(rows(true).map(row => row.id), current.map(row => row.id));
assert(current.every(row => !oldIds.has(row.id) && !row.conditions.length));
assert.equal(current.find(row => row.kind === "monster")?.currentHp, 30);
assert.equal(combat().round, 1);
assert.equal(combat().turnId, current.find(c => c.kind === "monster")?.id);
assert.equal(combat().encounterId, 1);
assert(current.every(row => row.encounterId === 1));
assert.equal(collections("battles").length, 1);
const archived = collections("battles")[0];
assert.equal(archived.id, "0");
assert.deepEqual(archived.data()?.combatants, frozen);
assert.deepEqual(archived.data()?.combat, saved(resumed));
assert(!JSON.stringify(collections("battleView").map(d => d.data())).includes("Secret weakness"));
await assert.rejects(api.startBattle("table", replacement), BattleError);
await assert.rejects(api.patchCombatant("table", frozen[0], { currentHp: 30 }), BattleError);
await assert.rejects(api.moveBattle("table", beforeEnd, saved(beforeEnd)), BattleError);
await assert.rejects(api.addCombatant("table", monsterRow(hound, beforeEnd.encounterId)), BattleError);
assert.deepEqual(rows(), current, "delayed actions from the old battle are rejected");

await api.moveBattle("table", combat(), saved(combat()));
game().combat = { round: 5, turnId: null, active: false, encounterId: 1 }; // saved without a turn
await api.startBattle("table", request("new"));
assert.equal(rows().length, 2, "a Hunters-only battle is valid");
api.subscribeBattleHistory("table", history => {
  assert.equal(history.length, 2);
  assert.equal(history[0].combat.round, 5);
  assert.equal(history[1].combatants[0].note, enemy.note);
}, assert.fail)();
game().status = "ended";
await assert.rejects(api.moveBattle("table", combat(), saved(combat())), BattleError);

// Older campaign sessions used a participants subcollection and kept each
// numbered roster next to the current one. Preserve each played roster once.
const legacy = { ...emptyEncounter(), round: 2, turnId: "latest", encounterId: 2 };
documents.set("games/legacy", { status: "active", campaignId: "camp", combat: legacy });
documents.set("games/legacy/participants/player", pc("hunter"));
const old = { ...privateRow, encounterId: undefined };
delete old.encounterId;
documents.set("games/legacy/combatants/first", old);
documents.set("games/legacy/combatants/second", { ...privateRow, encounterId: 1, currentHp: -3 });
documents.set("games/legacy/combatants/latest", {
  ...monsterRow({ ...hound, maxHp: null }, 2), tempHp: 6, damageTaken: 15, defeated: true,
  conditions: ["custom:Moon touched"], conditionSince: { "custom:Moon touched": 2 },
});
documents.set("games/legacy/combatants/unfinished", { ...privateRow, encounterId: 3 });
documents.set("games/legacy/battleView/first", old);
let oldRows: Combatant[] = [];
api.subscribeCombatants("legacy", false, value => { oldRows = value; })();
const groups = battleGroups(legacy, oldRows).sort((a, b) => a.combat.encounterId - b.combat.encounterId);
assert.deepEqual(groups.map(g => g.combat.round), [0, 0, 2], "unknown legacy rounds stay unknown");
assert.deepEqual(groups.map(g => g.combatants[0].id), ["first", "second", "latest"]);
const next: BattleRequest = { mode: "new", pcs: [hunter], encounter: legacy, combatantIds: ["latest"], enemies: [hound] };
await assert.rejects(api.startBattle("legacy", { ...next, pcs: [guest] }), BattleError);
documents.set("games/legacy/battles/0", { existing: true });
await assert.rejects(api.startBattle("legacy", next), BattleError);
assert.deepEqual(documents.get("games/legacy/battles/0"), { existing: true }, "archives cannot be overwritten");
documents.delete("games/legacy/battles/0");
await api.startBattle("legacy", next);
api.subscribeBattleHistory("legacy", history => {
  assert.deepEqual(history.map(row => row.id), ["2", "1", "0"]);
  assert.deepEqual(history[0].combatants[0], oldRows.find(row => row.id === "latest"));
  assert.equal(history[1].combatants[0].currentHp, -3);
}, assert.fail)();
assert.equal(list(ref(root, "games/legacy/battleView")).docs.length, 2);
assert.equal(list(ref(root, "games/legacy/combatants")).docs.length, 2);
const latest = normalizeEncounterState(documents.get("games/legacy")!.combat);
assert.equal(latest.encounterId, 4, "abandoned legacy IDs cannot capture new monsters");

// Rapid taps are ordered per row. Ending combat waits for the final save.
const state = useCombatStore.getState;
state().sync("legacy");
const target = state().combatants.find(row => row.kind === "monster")!;
const taps = [29, 28, 27, 26].map(currentHp => state().patch("legacy", target.id, { currentHp }));
assert.equal(state().combatants.find(c => c.id === target.id)?.currentHp, 26);
const finish = state().closeSessionEncounter("legacy", latest);
assert.deepEqual(await Promise.all([...taps, finish]), [true, true, true, true, true]);
assert.equal(documents.get(`games/legacy/combatants/${target.id}`)!.currentHp, 26);
const stopped = normalizeEncounterState(documents.get("games/legacy")!.combat);
assert(!stopped.active);
assert(!await state().patch("legacy", target.id, { currentHp: 22 }));
assert.equal(state().combatants.find(c => c.id === target.id)?.currentHp, 26, "a failed edit rolls back");
state().stop();

// Keep the DM's game listener frozen while transactions finish. The next tap
// must use the committed turn, even when the hunter's listener updates first.
game().status = "active";
state().sync("table");
const lagged = { id: "table", status: "active", dmUid: "dm", combat: combat() } as Game;
const view = (g = lagged, uid = "dm") => currentTurn(state(), g, uid)!;
const advance = () => state().nextTurn("table", { ...lagged, combat: view() }, state().combatants);
failCommit = true;
assert(!await advance());
failCommit = false;
assert.equal(view(), lagged.combat);
assert.equal(state().committedTurn, null);
assert(await advance());
assert.deepEqual(view(), combat());
assert.notEqual(view().turnId, lagged.combat!.turnId);
assert.equal(view(lagged, "player"), lagged.combat);
assert.equal(view({ ...lagged, id: "other" }), lagged.combat);
assert.equal(view({ ...lagged, status: "ended" }), lagged.combat);
const otherBattle = { ...lagged.combat!, encounterId: 77 };
assert.equal(view({ ...lagged, combat: otherBattle }), otherBattle);
assert(await advance());
assert.deepEqual(view(), combat());
const remote = { ...combat(), round: combat().round + 1, revision: combat().revision! + 1 };
await api.moveBattle("table", combat(), remote);
assert(!await state().closeSessionEncounter("table", view()), "a real conflict still rejects stale taps");
assert(combat().active);
const fresh = view({ ...lagged, combat: remote });
assert.equal(fresh, remote, "a newer live turn wins");
assert(await state().closeSessionEncounter("table", fresh));
assert(!combat().active);
assert.deepEqual(view(), combat());
assert(await state().startSessionEncounter("table", request("resume")));
assert.deepEqual(view(), combat(), "resuming a frozen listener restores the committed turn");
assert(await advance());
assert.deepEqual(view(), combat());
state().stop();
assert.equal(state().committedTurn, null);

// Preview uses the same planner, never the mocked database or another game's rows.
// A Delves lineup contains distinct wounded copies. Only the GM receives their row IDs.
documents.set("games/linked-map", {status:"active",campaignId:null,participantRoster:[],combat:emptyEncounter()});
let linkedIds:string[]=[];
await api.startBattle("linked-map",{
 mode:"start",encounter:emptyEncounter(),combatantIds:[],pcs:[],enemies:[],
 opponents:[0,1].map(i=>({template:hound,targetId:null,hidden:true,mapRow:{name:"Pack "+(i+1),maxHp:36,hp:18+i},
 onLinked:(_,__,ids)=>{linkedIds=ids;}}))
});
assert.equal(linkedIds.length,2);
assert.deepEqual(linkedIds.map(id=>documents.get("games/linked-map/combatants/"+id)?.currentHp),[18,19]);
for(const id of linkedIds){
 const view=documents.get("games/linked-map/battleView/"+id)!;
 assert.equal(view.currentHp??null,null);
 assert.equal(view.enemyTemplateId??null,null);
 assert.equal(view.mapRow,undefined);
}
console.log("Map opponents retain private individual HP and distinct battle IDs");

const preWaveTurn = normalizeEncounterState(documents.get("games/linked-map")!.combat as EncounterState);
let joined:string[]=[];
const waveRequest:BattleRequest={
 mode:"reinforce", encounter:preWaveTurn, pcs:[], enemies:[], combatantIds:linkedIds,
 opponents:[0,1].map(i=>({template:hound,hidden:true,targetId:null,
 mapRow:{token:"incoming"+i,name:"Reserve "+i,hp:12+i,maxHp:36},
 onLinked:(_,__,ids)=>{joined=ids;}}))
};
const beforeWave=structuredClone(documents);
failCommit=true;
await assert.rejects(api.startBattle("linked-map",waveRequest),/offline/);
failCommit=false;
assert.deepEqual(documents,beforeWave);
assert.equal(joined.length,0);
await assert.rejects(api.startBattle("linked-map",{...waveRequest,opponents:[waveRequest.opponents![0],waveRequest.opponents![0]]}),BattleError);
const arrived=await api.startBattle("linked-map",waveRequest);
assert.equal(joined.length,2);
assert.equal(arrived.round,preWaveTurn.round);
assert.equal(arrived.turnId,preWaveTurn.turnId);
assert.equal(arrived.encounterId,preWaveTurn.encounterId);
assert.equal(arrived.revision,preWaveTurn.revision!+1);
assert.equal(arrived.turnOrder!.length,4);
assert.equal(Math.abs(arrived.turnOrder!.indexOf(joined[0])-arrived.turnOrder!.indexOf(joined[1])),1);
for(const id of linkedIds)assert.deepEqual(documents.get("games/linked-map/combatants/"+id),beforeWave.get("games/linked-map/combatants/"+id));
for(const id of joined){
 const view=documents.get("games/linked-map/battleView/"+id)!;
 assert.equal(view.waveId,undefined);
 assert.equal(view.mapToken,undefined);
 assert.equal(view.currentHp??null,null);
 assert.equal(documents.get("games/linked-map/combatants/"+id)!.waveId,joined[0]);
}
await assert.rejects(api.startBattle("linked-map",waveRequest),BattleError);
await assert.rejects(api.startBattle("linked-map",{...waveRequest,encounter:arrived,combatantIds:arrived.turnOrder!}),BattleError);
const testRow=(id:string,initiative:number,kind:"monster"|"pc"="monster")=>({id,initiative,kind,characterId:id} as Combatant);
const seated=[testRow("p",20,"pc"),testRow("q",2,"pc"),testRow("a",1),testRow("b",14)];
const arriveAt=(score:number)=>insertWave(seated,[testRow("c",score)],{}).map(r=>r.id).indexOf("c");
assert.deepEqual([21,20,17,14,1].map(arriveAt),[0,2,2,4,4]);
assert.equal(insertWave(seated,[testRow("c",18)],{q:{group:2,total:2}})[1].id,"c");
console.log("Wave placement, private links, atomic rollback, duplicate and stale turn guards passed");
preview = true;
let turn = emptyEncounter();
const events = new EventTarget();
events.addEventListener("cs-preview-combat", event => { turn = (event as CustomEvent).detail.combat; });
Object.defineProperty(globalThis, "window", { value: events, configurable: true });
state().sync("preview-a");
const sample = (mode: BattleRequest["mode"], enemies: EnemyTemplate[] = []): BattleRequest => ({
  mode, enemies, encounter: turn, combatantIds: state().combatants.map(c => c.id), pcs: [hunter],
});
const localStart = sample("start", [enemy]);
assert.deepEqual(await Promise.all([state().startSessionEncounter("preview-a", localStart),
  state().startSessionEncounter("preview-a", localStart)]), [true, false]);
const step = (direction: "nextTurn" | "previousTurn") => state()[direction]("preview-a",
  { id: "preview-a", combat: turn, status: "active" } as Game, state().combatants);
const firstTurn = turn;
assert(!await step("previousTurn"), "no turn before the start of round one");
assert.equal(turn, firstTurn);
assert(await step("nextTurn"));
const secondTurn = turn;
assert.notEqual(secondTurn.turnId, firstTurn.turnId);
assert(await step("nextTurn"));
assert.equal(turn.round, 2);
assert.equal(turn.turnId, firstTurn.turnId);
assert(await step("previousTurn"));
assert.equal(turn.round, 1);
assert.equal(turn.turnId, secondTurn.turnId);
assert.equal(turn.revision, firstTurn.revision! + 3, "a correction is a new committed turn");
assert(await step("previousTurn"));
assert.equal(turn.turnId, firstTurn.turnId);
const foe = state().combatants.find(row => row.kind === "monster")!;
const tableGame = { id: "preview-a", dmUid: "dm", status: "active", combat: turn } as Game;
const card = { id: hunter.characterId, classId: "", sheet: { hpCur: "15", hpMax: "20", sanityMax: "10" }, madness: 2 } as HunterCard;
assert.equal(battleCommands(tableGame, "player", state().combatants, false, [card]), null);
assert.equal(battleCommands({ ...tableGame, status: "ended" }, "dm", state().combatants, false, [card]), null);
const activeGame = () => ({ ...tableGame, combat: turn });
const commands = () => battleCommands(activeGame(), "dm", state().combatants, false, [card])!;
const controls = commands();
assert(!await controls.previous(), "the DM can't back up before the first turn");
assert.doesNotMatch(JSON.stringify(controls), /Secret weakness|baseStats/);
const enemyControl = controls.target;
assert.equal(enemyControl.key, foe.id);
assert.equal(enemyControl.madness, undefined);
assert(!await enemyControl.adjust("addMadness", 1));
assert(!await enemyControl.adjust("damage", -3));
assert(await enemyControl.adjust("temporary", 5));
assert(await enemyControl.adjust("damage", 8));
const health = () => state().combatants.find(row => row.id === foe.id)!;
assert.equal(health().currentHp, 27);
assert.equal(health().tempHp, 0);
assert(await enemyControl.adjust("heal", 4));
assert.equal(health().currentHp, 30);
assert(await enemyControl.toggle("blinded"));
assert(health().conditions.includes("blinded"));
assert(await controls.next());
assert.notEqual(turn.turnId, tableGame.combat!.turnId);
const turnTwo = commands();
const actor = turnTwo.target.key;
assert.equal(turnTwo.target.madness?.value, 2);
assert(!await enemyControl.adjust("damage", 10), "a stale turn cannot affect the previous opponent");
assert(!await enemyControl.toggle("blinded"));
assert(await turnTwo.target.adjust("temporary", 5));
assert(await turnTwo.target.adjust("damage", 7));
assert(await turnTwo.target.adjust("addMadness", 2));
assert.equal(state().previewHunters.hunter.sheet?.hpCur, "13");
assert.equal(state().previewHunters.hunter.madness, 4);
assert.equal(health().currentHp, 30);
assert(await turnTwo.previous());
assert.equal(turn.turnId, tableGame.combat!.turnId);
assert.equal(turn.round, 1);
assert(!await state().jumpTurn(activeGame(), "missing"));
assert(!await state().reorder(activeGame(), [foe.id, foe.id]));
assert(!await state().reorder(activeGame(), [actor]));
assert(await state().reorder(activeGame(), [actor, foe.id]));
assert.equal(turn.turnId, foe.id);
assert.equal(turn.round, 1);
assert.deepEqual(initiativeOrder(state().combatants, turn).map(row => row.id), [actor, foe.id]);
assert(await commands().next());
assert.equal(turn.turnId, actor);
assert.equal(turn.round, 2);
assert(await commands().previous());
assert.equal(turn.round, 1);
assert(await state().jumpTurn(activeGame(), actor));
assert.equal(turn.round, 1);
assert.equal(turn.turnId, actor);
assert(await state().reorder(activeGame(), []));
assert.equal(initiativeOrder(state().combatants, turn)[0].id, foe.id);
assert.equal(turn.turnId, actor);
assert(await state().jumpTurn(activeGame(), foe.id));
assert(await state().patch("preview-a", foe.id, { currentHp: 1 }));
assert(await state().closeSessionEncounter("preview-a", turn));
assert(await state().startSessionEncounter("preview-a", {
  ...sample("resume", [hound]), quickEnemies: [{ name: "Stale foe", maxHp: null, ac: null, initiative: 0 }],
}));
assert.equal(state().combatants.length, 2, "resume ignores choices for a fresh encounter");
assert.equal(state().combatants.find(row => row.id === foe.id)?.currentHp, 1);
assert(await state().closeSessionEncounter("preview-a", turn));
assert(await state().startSessionEncounter("preview-a", sample("new", [hound])));
assert.equal(state().previewSessions["preview-a"].history[0].combatants.find(c => c.id === foe.id)?.currentHp, 1);
assert(!state().combatants.some(row => row.id === foe.id));
assert(!await enemyControl.adjust("damage", 4), "an old workshop target must not reach another battle");
state().sync("preview-b");
assert(!await controls.next(), "an old workshop command cannot advance a different session");
assert(!await turnTwo.previous(), "an old workshop command cannot rewind a different session");
assert.deepEqual(state().combatants, []);
assert(!await state().closeSessionEncounter("preview-a", turn));
state().sync("preview-a", true);
assert(state().combatants.every(c => !c.note && !c.baseStats));
assert(!await state().closeSessionEncounter("preview-a", turn));
state().stop();

// An improvised opponent can start a fight on its own with no known HP.
state().sync("preview-quick");
turn = emptyEncounter();
assert(await state().startSessionEncounter("preview-quick", {
  ...sample("start"), pcs: [], quickEnemies: [{ name: "Stray", maxHp: null, ac: null, initiative: -2 }],
}));
assert.equal(state().combatants[0].damageTaken, 0);
assert.equal(state().combatants[0].currentHp, null);
assert.equal(state().combatants[0].id, turn.turnId);

// An empty fight after the DM removes the last foe is still a saved battle.
// A legacy lobby placeholder with no turn remains an untouched preparation.
state().sync("preview-empty");
turn = emptyEncounter();
assert.equal(hasSavedBattle({ ...turn, round: 1, timerPhase: "untimed" }), false);
assert(await state().startSessionEncounter("preview-empty", { ...sample("start", [enemy]), pcs: [] }));
const last = state().combatants[0];
assert(await state().remove("preview-empty", last.id, {
  id: "preview-empty", combat: turn, status: "active",
} as Game, state().combatants));
assert.equal(turn.turnId, null);
assert(await state().addMonster("preview-empty", hound, turn.encounterId));
const reinforcement = state().combatants[0];
const emptyGame = () => ({ id: "preview-empty", combat: turn, status: "active" } as Game);
assert(await state().nextTurn("preview-empty", emptyGame(), state().combatants));
assert.equal(turn.round, 2, "the first reinforcement is already acting before the DM advances");
assert.equal(turn.turnId, reinforcement.id);
assert(await state().previousTurn("preview-empty", emptyGame(), state().combatants));
assert.equal(turn.round, 1);
assert(await state().remove("preview-empty", reinforcement.id, emptyGame(), state().combatants));
assert(await state().closeSessionEncounter("preview-empty", turn));
assert(hasSavedBattle(normalizeEncounterState(turn)));
assert(!await state().addMonster("preview-empty", hound, turn.encounterId));
assert(await state().startSessionEncounter("preview-empty", sample("new", [hound])));
assert.equal(state().previewSessions["preview-empty"].history[0].combatants.length, 0);
assert.equal(turn.encounterId, 1);
const previewWave = () => ({...sample("reinforce"), opponents:waveRequest.opponents});
const staleWave = previewWave();
assert(await state().nextTurn("preview-empty", emptyGame(), state().combatants));
assert(!await state().startSessionEncounter("preview-empty",staleWave));
const beforeJoin = turn;
assert(await state().startSessionEncounter("preview-empty",previewWave()));
assert.equal(turn.turnId,beforeJoin.turnId);
assert.equal(turn.round,beforeJoin.round);
assert.equal(turn.turnOrder!.length,4);
assert.equal(state().previewSessions["preview-empty"].history.length,1);
const cycle = new Set<string>();
const roundAtJoin=turn.round;
for(let i=0;i<4;i++){
  cycle.add(turn.turnId!);
  assert(await state().nextTurn("preview-empty",emptyGame(),state().combatants));
}
assert.equal(cycle.size,4);
assert.equal(turn.round,roundAtJoin+1);
assert.equal(turn.turnId,beforeJoin.turnId);
state().stop();
console.log(`Session battles passed (${transactions} synthetic transaction attempts, isolated preview).`);

{
  const { groupOrder } = await import("../src/features/campaignDesk/battles/lib/restOrder");
  const order = groupOrder([["a", 17, "P1"], ["b", 2, "P1"], ["c", 17, "E1"],
    ["d", 18, "E2"], ["e", 1, "E2"], ["f", 12, "P2"]].map(([id,total,key]) =>
      ({ id: String(id), total: +total, key: String(key), hunter: String(key).startsWith("P") })));
  if (order.flatMap(g => g.members.map(m => m.id)).join("") !== "deabcf") throw new Error("Split party or tie order");
}
