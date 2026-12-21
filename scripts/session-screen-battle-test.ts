// The public battle on the session screen: two Hunters, two enemies. Enemy
// stats are public by default: the Grave Hound shows HP and AC and is
// Bloodied. The DM hid the Moon Beast's stats (it carries a condition).
// Nothing hidden may reach the data or the markup.
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { previewCard, previewGame } from "../src/dev/preview";
import { Battle } from "../src/features/campaignDesk/display/components/BattleScreen";
import { battleChanges } from "../src/features/campaignDesk/display/lib/battleFeed";
import { playerRow } from "../src/features/campaignDesk/battles/lib/battle";
import { publicBattle, publicWound } from "../src/features/campaignDesk/lib/publicBattle";
import { SessionBattleSection } from "../src/features/game/components/SessionBattleSection";
import { emptyEncounter } from "../src/features/play/lib/turnTimer";
import type { Combatant } from "../src/types";

const now = Date.now();
const maria = { ...previewCard("maria"), name: "Lady Maria", notTonight: true, currentHp: 9 };
const eileen = { ...previewCard("eileen"), name: "Eileen", notTonight: false, currentHp: 31 };
const secretNote = "Howls at the moon when below 10 HP";
const rows: Combatant[] = [
  { id: "m1", kind: "monster", name: "Moon Beast", characterId: null, initiative: 18, ac: 17, maxHp: 137, currentHp: 23,
    tempHp: 0, damageTaken: 114, conditions: ["poisoned"], conditionSince: { poisoned: 1 }, note: secretNote,
    hideHp: true, hideStats: true, createdAt: now },
  { id: "pc1", kind: "pc", name: "Lady Maria", characterId: maria.id, initiative: 16, conditions: ["frightened"],
    conditionSince: { frightened: 2 }, createdAt: now },
  { id: "m2", kind: "monster", name: "Grave Hound", characterId: null, initiative: 12, ac: 12, maxHp: 18, currentHp: 7,
    tempHp: 0, conditions: [], note: "Fast", createdAt: now },
  { id: "pc2", kind: "pc", name: "Eileen", characterId: eileen.id, initiative: 9, conditions: [], createdAt: now },
];
const game = { ...previewGame(), title: "The Sunless Vault",
  combat: { ...emptyEncounter(), active: true, encounterId: 0, round: 3, turnId: "m2" } };
const battle = publicBattle(game, rows, [maria, eileen]);
assert.ok(battle);
const [beast, lady, hound, crow] = battle.rows;

// Hidden enemy: no HP, no wound word, no AC, no note; its condition is public.
assert.equal(beast.health, undefined);
assert.equal(beast.wound, undefined);
assert.equal(beast.ac, undefined);
assert.deepEqual(beast.conditions, [{ name: "Poisoned", rounds: 3 }]);
// Default enemy: exact HP, Bloodied and AC, never its note.
assert.deepEqual(hound.health, { current: 7, max: 18, damage: 11, temp: 0 });
assert.equal(hound.wound, "bloodied");
assert.equal(hound.ac, 12);
// Old rows stored an opt-in `revealHp: false` under the hidden-by-default
// model. That was never an explicit hide, so they show under the new default.
const legacy = { ...rows[2], revealHp: false, revealStats: false } as Combatant;
const old = publicBattle(game, [rows[0], rows[1], legacy, rows[3]], [maria, eileen]);
assert.equal(old?.rows[2].ac, 12);
assert.deepEqual(old?.rows[2].health, hound.health);
// Hiding only one stat keeps the other public.
const acOnly = publicBattle(game, rows.map(row => row.id === "m2" ? { ...row, hideHp: true } : row), [maria, eileen]);
assert.equal(acOnly?.rows[2].ac, 12);
assert.equal(acOnly?.rows[2].health, undefined);
const hpOnly = publicBattle(game, rows.map(row => row.id === "m2" ? { ...row, hideStats: true } : row), [maria, eileen]);
assert.equal(hpOnly?.rows[2].ac, undefined);
assert.deepEqual(hpOnly?.rows[2].health, hound.health);
// The player projection written to Firestore drops hidden stats and notes.
const projected = playerRow(rows[0]);
for (const key of ["ac", "maxHp", "currentHp", "damageTaken", "tempHp", "note"] as const) assert.equal(projected[key], null, key);
assert.equal(playerRow(rows[2]).ac, 12);
assert.equal(playerRow(rows[2]).note, null);
// Hunters: HP, AC, Madness, the art, Not Tonight!.
assert.equal(lady.wound, "bloodied");
assert.equal(typeof lady.ac, "number");
assert.ok(lady.madness);
assert.equal(lady.notTonight, true);
assert.ok(lady.look?.startsWith("/world/"));
assert.equal(crow.wound, "unhurt");
assert.equal(crow.notTonight, false);
const data = JSON.stringify(battle);
for (const leak of [secretNote, "137", "114", "\"17\"", ":17,", ":23,"]) assert.ok(!data.includes(leak), "Leaked " + leak);

const html = renderToStaticMarkup(createElement(Battle, { battle }));
for (const text of ["Round 3", "Now acting", "Grave Hound", "Up next", "Eileen", "Poisoned", "Frightened",
  "HP hidden", "Bloodied", "7 / 18 HP", "12 AC", `9 / ${lady.health?.max} HP`, `${lady.ac} AC`, "Not Tonight! ready", "Initiative order"]) {
  assert.ok(html.includes(text), "Missing " + text);
}
for (const leak of [secretNote, "Fast", "137", "23 / ", "114", "17 AC"]) assert.ok(!html.includes(leak), "Markup leaked " + leak);
assert.match(html, /data-acted="true"[^>]*>.*Moon Beast/s, "Earlier turns this round are dimmed");
const compact = renderToStaticMarkup(createElement(Battle, { battle, compact: true }));
assert.ok(compact.includes("is-compact") && !compact.includes("Recent events"));

// Words only from visible HP.
assert.equal(publicWound(undefined, false), undefined);
assert.equal(publicWound(undefined, true), "down");
assert.equal(publicWound({ current: 18, max: 18, damage: 0, temp: 0 }, false), "unhurt");
assert.equal(publicWound({ current: 12, max: 18, damage: 6, temp: 0 }, false), "hurt");
assert.equal(publicWound({ current: 4, max: 18, damage: 14, temp: 0 }, false), "near-death");
assert.equal(publicWound({ current: 0, max: 18, damage: 18, temp: 0 }, false), "down");

// The feed: public changes only, never from hidden HP.
const later = publicBattle(game, rows.map(row =>
  row.id === "m1" ? { ...row, currentHp: 3, conditions: [], defeated: true }
    : row.id === "m2" ? { ...row, currentHp: 2, conditions: ["prone"], conditionSince: { prone: 3 } } : row,
), [maria, eileen]);
assert.ok(later);
assert.deepEqual(battleChanges(battle.rows, later.rows).map(event => event.text), [
  "Poisoned ends on Moon Beast", "Moon Beast is defeated", "Grave Hound takes 5 damage", "Grave Hound is Prone",
]);
assert.deepEqual(battleChanges([], battle.rows), [], "A new battle starts with an empty feed");
// A hidden-HP enemy at 0 HP, not marked defeated by the DM: no event, no word.
const hiddenDrop = publicBattle(game, rows.map(row => row.id === "m1" ? { ...row, currentHp: 0, damageTaken: 137 } : row), [maria, eileen]);
assert.ok(hiddenDrop);
assert.deepEqual(battleChanges(battle.rows, hiddenDrop.rows), [], "Hidden HP changes never reach the feed");
assert.equal(hiddenDrop.rows[0].wound, undefined);
assert.equal(hiddenDrop.rows[0].defeated, false);

// The player's session panel: "No battle" outside one; round and turn during it.
const none = renderToStaticMarkup(createElement(SessionBattleSection, { battle: null }));
assert.ok(none.includes("No battle") && !none.includes("Round"));
const panel = renderToStaticMarkup(createElement(SessionBattleSection, { battle, characterId: eileen.id }));
for (const text of ["Round 3", "Now acting", "Grave Hound", "You’re up next", "Moon Beast", "7 / 18", `AC ${lady.ac}`, `9 / ${lady.health?.max}`, "AC 12", "(you)", "+"]) {
  assert.ok(panel.includes(text), "Panel missing " + text);
}
assert.ok(!panel.includes("No battle"));
for (const leak of [secretNote, "Fast", "137", "23 / ", "114", "AC 17"]) assert.ok(!panel.includes(leak), "Panel leaked " + leak);
assert.match(panel, /<li data-kind="monster"><span[^>]*>18<\/span><span[^>]*>Moon Beast<\/span><span class="session-battle-ac"><\/span><span class="session-battle-state"><\/span>/,
  "A hidden enemy gets no HP, AC or health word");
// Default enemy: HP and AC appear. Hiding them per enemy removes both.
assert.ok(panel.includes("AC 12") && panel.includes("7 / 18"), "A default enemy's HP and AC appear");
const hidden = publicBattle(game, rows.map(row => row.id === "m2" ? { ...row, hideHp: true, hideStats: true } : row), [maria, eileen]);
assert.ok(hidden);
const hiddenStats = renderToStaticMarkup(createElement(SessionBattleSection, { battle: hidden }));
assert.ok(!hiddenStats.includes("AC 12") && !hiddenStats.includes("7 / 18"), "A hidden enemy's HP and AC never appear");
const myTurn = renderToStaticMarkup(createElement(SessionBattleSection, {
  battle: { ...battle, activeIndex: 3 }, characterId: eileen.id }));
assert.ok(myTurn.includes("You’re up") && myTurn.includes("data-up"), "This hunter's turn is highlighted");
console.log("Session screen battle passed: enemy HP/AC shown by default, hidden enemy stats absent from data and markup.");
