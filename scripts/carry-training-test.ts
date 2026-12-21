// Carrying capacity bands and weapon training — what a player sees on the
// Pack, Hunter and Attacks pages (core-rulebook.txt [page 40], [page 12]).
import { strict as assert } from "node:assert";
import { carryBands, carryCondition, coinWeight, totalCarriedWeight } from "../src/lib/inventory";
import { emptySheetCard, weaponAttackParts, weaponProficienciesOf } from "../src/lib/character";
import { WEAPON_FACTS } from "../src/data/weapons";
import { carryLoad, headroomSentence, loadAfter, loadHeadline, loadHeadroom, loadPosition, loadSentence } from "../src/features/hunter/lib/carryLoad";
import { breakdownFor } from "../src/features/hunter/lib/calculationBreakdowns";
import { weaponBadgeBreakdown, weaponKind, weaponProficiency, weaponTraining, weaponTrainingBreakdown } from "../src/features/hunter/lib/weaponTraining";
import { weaponTag, weaponTrainingList } from "../src/features/hunter/lib/weaponTrainingList";
import { weaponAttacks } from "../src/features/hunter/lib/hunterAttacks";
import { automationFor } from "../src/features/hunter/lib/characterAutomation";
import type { HunterCard } from "../src/types";

const base = emptySheetCard({ ownerUid: "test", email: "test@example.com", displayName: "Tester" });
const hunter = (patch: Partial<HunterCard>): HunterCard => ({
  ...base, level: 5, classId: "warden", abilities: { str: 8, dex: 14, con: 12, int: 10, wis: 12, cha: 10 },
  skillProficiencies: [], inventory: [], coins: 0, ...patch,
});

// --- Bands: Strength 8 → 16 / 40 / 80 / 120 lb ---
const bands = carryBands(8);
assert.deepEqual(bands.map((band) => [band.label, band.maxLb, band.speedDelta]), [
  ["Featherweight", 16, 5], ["Normal", 40, 0], ["Encumbered", 80, -10], ["Heavily Encumbered", 120, -20],
]);
// Each limit is inclusive ("no more than"); one ounce over moves you up.
const at = (lb: number) => carryCondition(8, lb).label;
assert.equal(at(0), "Featherweight");
assert.equal(at(16), "Featherweight", "≤ STR × 2 is Featherweight");
assert.equal(at(16.1), "Normal");
assert.equal(at(40), "Normal", "≤ STR × 5 is Normal");
assert.equal(at(40.1), "Encumbered", "more than STR × 5 is Encumbered");
assert.equal(at(80), "Encumbered");
assert.equal(at(80.1), "Heavily Encumbered", "more than STR × 10 is Heavily Encumbered");
assert.equal(at(120), "Heavily Encumbered");
assert.equal(at(120.1), "Over Capacity", "more than STR × 15 is Over Capacity");
assert.equal(carryCondition(8, 30).maxLb, 40, "the condition carries its own upper limit");
assert.equal(carryCondition(8, 130).maxLb, null, "Over Capacity has no upper limit");
assert.match(bands[2].effect, /Acrobatics, Stealth and DEX saves/, "Encumbered keeps its disadvantage (core rulebook + players card)");

// --- Coins: 50 to the pound ---
assert.equal(coinWeight({ coins: 50 }), 1);
assert.equal(coinWeight({ coins: 25 }), 0.5);
assert.equal(totalCarriedWeight(hunter({ coins: 100 })), 2, "coins count toward carried weight");

// --- Load summary + headline ---
const daggers = hunter({ inventory: [{ itemId: "dagger", qty: 34 }] }); // 34 lb (1 lb each)
const load = carryLoad(daggers);
assert.equal(load.weight, 34);
assert.equal(load.capacity, 120);
assert.equal(loadHeadline(load), "Normal (up to 40 lb)");
assert.equal(loadSentence(load), "Carrying 34 lb · Normal (up to 40 lb)");
assert.equal(loadHeadline(carryLoad(hunter({ inventory: [{ itemId: "greatclub", qty: 13 }] }))), "Over Capacity (over 120 lb)");
// The scale: four equal quarters, so 34 lb sits (34-16)/(40-16) of the way through the second.
assert.equal(loadPosition(load), 25 + ((34 - 16) / 24) * 25);
assert.equal(loadPosition({ weight: 0, bands }), 0);
assert.equal(loadPosition({ weight: 16, bands }), 25);
assert.equal(loadPosition({ weight: 500, bands }), 100);

// Headroom: the next step up, in pounds.
assert.deepEqual({ ...loadHeadroom(load), band: undefined }, { lb: 6, next: "Encumbered", band: undefined });
assert.match(headroomSentence(load), /^6 lb of room before Encumbered \(−10 ft speed/);
assert.equal(loadHeadroom(carryLoad(hunter({}))).next, "Normal", "Featherweight's next step is Normal");
const heavily = carryLoad(hunter({ inventory: [{ itemId: "dagger", qty: 100 }] }));
assert.equal(heavily.condition.label, "Heavily Encumbered");
assert.equal(loadHeadroom(heavily).next, "Over Capacity");
assert.equal(loadHeadroom(heavily).lb, 20);
const over = carryLoad(hunter({ inventory: [{ itemId: "dagger", qty: 130 }] }));
assert.equal(headroomSentence(over), "10 lb over capacity: drop something to carry normally.");

// Picking something up: does it tip you into another band?
assert.deepEqual(loadAfter(load, 5), { weight: 39, label: "Normal", changes: false, worse: false });
assert.deepEqual(loadAfter(load, 7), { weight: 41, label: "Encumbered", changes: true, worse: true });
assert.deepEqual(loadAfter(load, -20), { weight: 14, label: "Featherweight", changes: true, worse: false });

// Breakdown and sheet agree; the speed on the sheet follows the band.
assert.equal(breakdownFor(daggers, "weightCondition")?.total, String(automationFor(daggers).fields.weightCondition));
assert.ok(breakdownFor(daggers, "weightCondition")?.lines.some((line) => line.value === "40 lb"), "the breakdown lists this hunter's limits");
const light = hunter({});
const heavy = hunter({ inventory: [{ itemId: "dagger", qty: 50 }] }); // 50 lb → Encumbered
const speed = (card: HunterCard) => Number.parseInt(String(automationFor(card).fields.speed), 10);
assert.equal(speed(light) - speed(heavy), 15, "Featherweight (+5) → Encumbered (−10) is a 15 ft swing");
assert.equal(breakdownFor(hunter({ coins: 100 }), "weight")?.total, "2 lb");

// Bloodbound level 20 Primal Champion: the table uses the boosted Strength.
const champion = hunter({ classId: "bloodbound", level: 20, abilities: { str: 16, dex: 10, con: 16, int: 8, wis: 10, cha: 8 } });
assert.equal(carryLoad(champion).str, 20);
assert.equal(carryLoad(champion).bands[1].maxLb, 100);

// --- Weapon training ---
assert.equal(weaponTraining(hunter({})).summary, "Simple and Martial weapons", "Warden");
assert.equal(weaponTraining(hunter({ classId: "deepcaller" })).summary, "Simple weapons", "Deepcaller");
assert.equal(weaponTraining(hunter({ classId: "stalker" })).summary, "Simple weapons and Martial weapons with the Finesse or Light property");
const zealot = hunter({ classId: "deepcaller", subclassId: "hunter-zealot", level: 3 });
assert.equal(weaponTraining(zealot).summary, "Simple and Martial weapons", "Zealot Training adds Martial weapons");
assert.ok(weaponTraining(zealot).sources.some((entry) => /Zealot Training/.test(entry.source)));
assert.equal(weaponTraining(hunter({ classId: "deepcaller", subclassId: "hunter-zealot", level: 2 })).summary, "Simple weapons", "not before level 3");
const featDeepcaller = hunter({ classId: "deepcaller", feats: ["Martial Weapon Training"] });
assert.equal(weaponProficienciesOf(featDeepcaller), "Simple and Martial weapons", "the feat adds Martial weapons");
// A Stalker with the feat is trained with every Martial weapon, not only Finesse/Light ones.
const featStalker = hunter({ classId: "stalker", feats: ["Martial Weapon Training"] });
assert.equal(weaponAttackParts(featStalker, WEAPON_FACTS.greatsword).proficient, true);
assert.equal(weaponAttackParts(hunter({ classId: "stalker" }), WEAPON_FACTS.greatsword).proficient, false);
assert.equal(weaponAttackParts(hunter({ classId: "stalker" }), WEAPON_FACTS.rapier).proficient, true);
assert.equal(weaponTrainingBreakdown(zealot).total, "Simple and Martial weapons");

// Per-weapon badge on the Attacks page.
const deepcaller = hunter({ classId: "deepcaller", inventory: [{ itemId: "greatsword", qty: 1 }, { itemId: "dagger", qty: 1 }] });
const attacks = weaponAttacks(deepcaller);
const greatsword = attacks.find((entry) => entry.name === "Greatsword")!;
const dagger = attacks.find((entry) => entry.name === "Dagger")!;
assert.equal(greatsword.proficient, false);
assert.equal(greatsword.training?.total, "Not proficient");
assert.match(greatsword.training!.note!, /do not add your Proficiency Bonus/);
assert.equal(dagger.training?.total, "Proficient");
assert.equal(weaponBadgeBreakdown(deepcaller, "Dagger", WEAPON_FACTS.dagger).lines.at(-1)?.value, "+3", "level 5 Proficiency Bonus");
assert.equal(weaponBadgeBreakdown(deepcaller, "Greatsword", WEAPON_FACTS.greatsword).lines.find((line) => line.label === "Why not")?.value, "Deepcaller: Simple weapons only");

// Why, per weapon.
assert.deepEqual(weaponProficiency(hunter({}), WEAPON_FACTS["hunter-rifle"]), { proficient: true, why: "Warden class" });
assert.deepEqual(weaponProficiency(zealot, WEAPON_FACTS.pistol), { proficient: true, why: "Zealot Training (Hunter Zealot)" });
assert.deepEqual(weaponProficiency(featDeepcaller, WEAPON_FACTS.longsword), { proficient: true, why: "Martial Weapon Training feat" });
assert.equal(weaponProficiency(featDeepcaller, WEAPON_FACTS.dagger).why, "Deepcaller class", "the class reason wins when both apply");
assert.equal(weaponKind(WEAPON_FACTS["hunter-rifle"]), "Martial Ranged");
assert.deepEqual(weaponTag(deepcaller, "pistol"), { kind: "Martial Ranged", proficient: false, mastery: { mastered: false, property: "Vex", label: "No mastery" } });
assert.equal(weaponTag(deepcaller, "rope"), null);

// The all-weapons page: four groups, every weapon once, carried ones flagged.
const list = weaponTrainingList(deepcaller);
assert.deepEqual(list.map((group) => group.kind), ["Simple Melee", "Simple Ranged", "Martial Melee", "Martial Ranged"]);
assert.equal(list.flatMap((group) => group.rows).length, Object.values(WEAPON_FACTS).filter((facts) => facts.category !== "Unarmed").length);
assert.deepEqual(list[0].shared, { proficient: true, why: "Deepcaller class" });
assert.deepEqual(list[3].shared, { proficient: false, why: "Deepcaller: Simple weapons only" });
assert.ok(list[2].rows.find((row) => row.id === "greatsword")?.carried, "carried weapons are flagged");
// Stalker: Martial Melee is mixed (Finesse/Light yes, others no), so each row says why.
const stalkerMartial = weaponTrainingList(hunter({ classId: "stalker" })).find((group) => group.kind === "Martial Melee")!;
assert.equal(stalkerMartial.shared, undefined);
assert.equal(stalkerMartial.rows.find((row) => row.id === "rapier")?.proficient, true);
assert.deepEqual(stalkerMartial.rows.find((row) => row.id === "greatsword"), { id: "greatsword", name: "Greatsword", carried: false, proficient: false, why: "Stalker: Martial only if Finesse or Light" });

console.log("carry-training: ok");
