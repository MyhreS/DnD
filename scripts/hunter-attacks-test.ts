// The Attacks page's roll guide: to-hit and damage dice per weapon, Rite
// attacks / save DCs, and class dice at the hunter's level.
import { strict as assert } from "node:assert";
import { emptySheetCard } from "../src/lib/character";
import { doubledDice, weaponAttacks, withModifier } from "../src/features/hunter/lib/hunterAttacks";
import { performerMadness, riteAttacks } from "../src/features/hunter/lib/riteAttacks";
import { classDice } from "../src/features/hunter/lib/classDice";
import { weaponDamageBonuses } from "../src/features/hunter/lib/weaponDamageBonuses";
import { getClass } from "../src/data/classes";
import type { HunterCard } from "../src/types";

const base = emptySheetCard({ ownerUid: "test", email: "test@example.com", displayName: "Tester" });
const hunter = (patch: Partial<HunterCard>): HunterCard => ({
  ...base,
  level: 3,
  abilities: { str: 10, dex: 14, con: 12, int: 10, wis: 12, cha: 10 },
  skillProficiencies: [],
  ...patch,
});
const byName = (card: HunterCard, name: string) => {
  const attack = weaponAttacks(card).find((entry) => entry.name === name);
  assert.ok(attack, `${name} is listed`);
  return attack;
};

assert.equal(withModifier("1d10", 3), "1d10 + 3");
assert.equal(withModifier("1d10", -1), "1d10 − 1");
assert.equal(withModifier("1d10", 0), "1d10");
assert.equal(doubledDice("2d6"), "4d6", "a critical hit doubles the dice count");

// --- Scout with a Hunter Rifle: DEX 14 (+2), Proficiency +2 [page 43] ---
const scout = hunter({ classId: "scout", inventory: [{ itemId: "hunter-rifle", qty: 1 }, { itemId: "bullets", qty: 20 }, { itemId: "dagger", qty: 1 }] });
const rifle = byName(scout, "Hunter Rifle");
assert.equal(rifle.toHit.text, "1d20 + 4", "ranged attack: d20 + DEX + Proficiency");
assert.equal(rifle.damage.text, "1d10 + 2", "damage adds the attack's ability modifier");
assert.equal(rifle.damageType, "Piercing");
assert.equal(rifle.critical, "2d10 + 2", "critical: weapon dice twice, modifier once");
assert.equal(rifle.range, "Range 100/400 ft");
assert.deepEqual(rifle.ammo, [{ name: "Bullets", count: 20 }], "Bullet ammunition is counted from the pack");
assert.equal(rifle.toHit.breakdown?.total, rifle.toHit.text, "the to-hit breakdown ends on the shown roll");
assert.equal(rifle.damage.breakdown?.total, rifle.damage.text, "the damage breakdown ends on the shown roll");
assert.ok(rifle.toHit.breakdown?.lines.some((line) => line.label === "Proficiency Bonus" && line.value === "+2"));
assert.ok(rifle.riders.some((rider) => rider.label === "Hunter's Mark" && rider.value === "+1d6"), "Hunter's Mark adds 1d6 to a hit");
assert.ok(!rifle.riders.some((rider) => rider.label === "Blood-Tensed"), "Blood-Tense is melee only");
assert.equal(weaponAttacks(scout)[0].name, "Hunter Rifle", "the hardest-hitting weapon leads when none is in hand");
assert.equal(weaponAttacks(scout).at(-1)?.name, "Unarmed Strike", "every hunter can make an Unarmed Strike");

// Weapons in a hand come first.
const holding = { ...scout, slotAssignments: { dagger: ["hand" as const] } };
assert.equal(weaponAttacks(holding)[0].name, "Dagger", "a held weapon is listed first");
assert.equal(weaponAttacks(holding)[0].held, true);

// Finesse uses the better of STR and DEX; Versatile shows the two-handed die.
const finesse = byName(hunter({ classId: "brute", abilities: { str: 16, dex: 12, con: 12, int: 10, wis: 10, cha: 10 }, inventory: [{ itemId: "rapier", qty: 1 }, { itemId: "longsword", qty: 1 }] }), "Rapier");
assert.equal(finesse.ability, "STR");
assert.equal(finesse.toHit.text, "1d20 + 5");
const longsword = byName(hunter({ classId: "brute", abilities: { str: 16, dex: 12, con: 12, int: 10, wis: 10, cha: 10 }, inventory: [{ itemId: "longsword", qty: 1 }] }), "Longsword");
assert.equal(longsword.damage.text, "1d8 + 3");
assert.equal(longsword.twoHanded, "1d10 + 3", "Versatile: the larger die in two hands");

// Not proficient: no Proficiency Bonus [page 12].
const clumsy = byName(hunter({ classId: "deepcaller", abilities: { str: 14, dex: 10, con: 12, int: 16, wis: 10, cha: 10 }, inventory: [{ itemId: "greatsword", qty: 1 }] }), "Greatsword");
assert.equal(clumsy.proficient, false);
assert.equal(clumsy.toHit.text, "1d20 + 2", "a Deepcaller adds only STR to a Greatsword");

// Unarmed Strike: 1 + STR modifier, minimum 1 [page 15].
assert.equal(byName(hunter({ classId: "scout", abilities: { str: 16, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } }), "Unarmed Strike").damage.text, "4");
assert.equal(byName(hunter({ classId: "scout", abilities: { str: 6, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } }), "Unarmed Strike").damage.text, "1", "Unarmed Strike deals at least 1");

// A found weapon keeps the numbers the table recorded.
const found = hunter({ classId: "scout", inventory: [{ itemId: "custom-cleaver", qty: 1 }], customItems: [{ id: "custom-cleaver", name: "Saw Cleaver", category: "Weapon", carry: "Significant", weightLb: 6, attackBonus: "+6", damage: "1d8 + 4 slashing" } as never] });
const cleaver = byName(found, "Saw Cleaver");
assert.equal(cleaver.toHit.text, "+6");
assert.equal(cleaver.damage.text, "1d8 + 4 slashing");
assert.equal(cleaver.recorded, true);

// --- Class dice from the Features tables ---
const stalker = classDice(hunter({ classId: "stalker", level: 5 }));
assert.equal(stalker.find((die) => die.label === "Sneak Attack")?.roll, "+3d6", "Sneak Attack is 3d6 at Stalker 5");
const warden = classDice(hunter({ classId: "warden", level: 5, abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 16, cha: 10 } }));
const bands = warden.find((die) => die.label === "Bands Directive");
assert.equal(bands?.roll, "1d8", "Bands Directive die is a d8 at Warden 5");
assert.equal(bands?.uses, "9 per Long Rest", "Wisdom +3 × 3 uses at level 5");
const bloodbound = hunter({ classId: "bloodbound", level: 5, abilities: { str: 16, dex: 10, con: 14, int: 10, wis: 10, cha: 10 }, inventory: [{ itemId: "greataxe", qty: 1 }] });
assert.equal(classDice(bloodbound).find((die) => die.label === "Blood Frenzy")?.roll, "+2 damage");
assert.ok(weaponDamageBonuses(bloodbound, getClass("bloodbound")!).some((bonus) => bonus.label === "Blood Frenzy" && bonus.value === "+2"), "Blood Frenzy Damage is a weapon rider");
assert.ok(byName(bloodbound, "Greataxe").riders.some((rider) => rider.label === "Blood Frenzy"));
assert.equal(classDice(hunter({ classId: "scout", level: 20 })).find((die) => die.label === "Hunter's Mark")?.roll, "+1d10", "Hunter's Mark becomes a d10 at level 20");
const commander = weaponDamageBonuses(hunter({ classId: "warden", subclassId: "commander", level: 11 }), getClass("warden")!);
assert.equal(commander.find((bonus) => bonus.label === "Commander's Strike")?.value, "+1d10 Directive die", "the Directive die grows with Warden level");

// --- Rites & Whispers: Rite attack = d20 + INT + PB; DC = 8 + INT + PB [page 75] ---
const deepcaller = hunter({ classId: "deepcaller", level: 5, abilities: { str: 8, dex: 12, con: 12, int: 16, wis: 10, cha: 10 }, preparedWhispers: ["eldritch-blast", "eldritch-lightning"] });
const rites = riteAttacks(deepcaller);
const blast = rites.find((rite) => rite.id === "eldritch-blast");
assert.equal(blast?.attack?.text, "1d20 + 6", "Rite attack: d20 + INT 3 + PB 3");
assert.equal(blast?.damage.text, "2 × 1d10", "Eldritch Blast fires two beams at level 5");
const lightning = rites.find((rite) => rite.id === "eldritch-lightning");
assert.equal(lightning?.save?.text, "DC 14", "Rite Save DC = 8 + INT 3 + PB 3");
assert.equal(lightning?.save?.ability, "Constitution");
assert.equal(lightning?.save?.breakdown?.total, "14");
assert.ok(rites.some((rite) => rite.id === "eldritch-rebuke" && rite.damage.text === "4d10"), "Level 1 Rites reach Strain level 3 at Deepcaller 5");
assert.equal(riteAttacks(hunter({ classId: "scout" })).length, 0, "non-casters have no Rite attacks");
assert.equal(performerMadness("You speak power to unfathomable truths, suffer 4 Madness."), 4);
assert.equal(performerMadness("The creature then gains the Blinded condition and suffers 5 Madness."), undefined, "Madness dealt to a target is not the performer's cost");

console.log("hunter attacks: ok");
