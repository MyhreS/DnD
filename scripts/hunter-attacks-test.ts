// The Attacks page's roll guide: to-hit and damage dice per weapon, Rite
// attacks / save DCs, and class dice at the hunter's level.
import { strict as assert } from "node:assert";
import { emptySheetCard } from "../src/lib/character";
import { damageSummary, doubledDice, weaponAttacks, withModifier } from "../src/features/hunter/lib/hunterAttacks";
import { performerMadness, riteAttacks } from "../src/features/hunter/lib/riteAttacks";
import { classDice } from "../src/features/hunter/lib/classDice";
import { classDieUses, featureSection } from "../src/features/hunter/lib/classDieUses";
import { CLASS_DIE_RULES } from "../src/data/classDieUses";
import { CLASSES } from "../src/data/classes";
import { weaponDamageBonuses } from "../src/features/hunter/lib/weaponDamageBonuses";
import { attackAction } from "../src/features/hunter/lib/attackAction";
import { ammoKind, ammoSupply, loadedStack, withLoadedAmmo, pickUpWeapon, throwWeapon, thrownList } from "../src/features/hunter/lib/attackSupplies";
import { WEAPON_FACTS } from "../src/data/weapons";
import { totalCarriedWeight } from "../src/lib/inventory";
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

// --- Class features from the Features tables ---
const stalker = classDice(hunter({ classId: "stalker", level: 5 }));
assert.equal(stalker.find((die) => die.label === "Sneak Attack")?.roll, "+3d6", "Sneak Attack is 3d6 at Stalker 5");
const warden = classDice(hunter({ classId: "warden", level: 5, abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 16, cha: 10 } }));
const bands = warden.find((die) => die.label === "Bands Directive");
assert.equal(bands?.roll, "1d8", "Bands Directive die is a d8 at Warden 5");
assert.equal(bands?.uses, "9 per Short or Long Rest", "Wisdom +3 × 3 uses at level 5, back on a Short Rest (Effectiveness)");
const bloodbound = hunter({ classId: "bloodbound", level: 5, abilities: { str: 16, dex: 10, con: 14, int: 10, wis: 10, cha: 10 }, inventory: [{ itemId: "greataxe", qty: 1 }] });
assert.equal(classDice(bloodbound).find((die) => die.label === "Blood Frenzy")?.roll, "+2");
assert.ok(weaponDamageBonuses(bloodbound, getClass("bloodbound")!).some((bonus) => bonus.label === "Blood Frenzy" && bonus.value === "+2"), "Blood Frenzy Damage is a weapon rider");
assert.ok(byName(bloodbound, "Greataxe").riders.some((rider) => rider.label === "Blood Frenzy"));
assert.equal(classDice(hunter({ classId: "scout", level: 20 })).find((die) => die.label === "Hunter's Mark")?.roll, "+1d10", "Hunter's Mark becomes a d10 at level 20");
const commander = weaponDamageBonuses(hunter({ classId: "warden", subclassId: "commander", level: 11 }), getClass("warden")!);
assert.equal(commander.find((bonus) => bonus.label === "Commander's Strike")?.value, "+1d10 Directive die", "the Directive die grows with Warden level");

// --- Every use of each class die, at level and path [pages 49–92] ---
const wis16 = { str: 10, dex: 10, con: 10, int: 10, wis: 16, cha: 10 };
const names = (uses: { name: string }[]) => uses.map((use) => use.name);
const warden1 = classDice(hunter({ classId: "warden", level: 1, abilities: wis16 })).find((die) => die.key === "bands")!;
assert.equal(warden1.uses, "6 per Long Rest", "Warden 1: Wisdom +3 × 2, all back on a Long Rest");
assert.equal(warden1.usesDetail, "Wisdom +3 × 2");
assert.equal(warden1.actions.rest, "All on a Long Rest");
assert.deepEqual(names(warden1.actions.uses), ["Bands Directive", "Demoralize", "Sense Your Enemy (again)"]);
assert.equal(warden1.actions.next?.name, "Tactical Mind", "the next use is teased with its level");
assert.equal(warden1.actions.next?.level, 2);
const commander5 = classDice(hunter({ classId: "warden", subclassId: "commander", level: 5, abilities: wis16 })).find((die) => die.key === "bands")!;
assert.equal(commander5.uses, "9 per Short or Long Rest");
assert.equal(commander5.usesDetail, "Wisdom +3 × 3");
assert.equal(commander5.actions.rest, "All on a Short or Long Rest", "Effectiveness: Short or Long Rest from level 5");
assert.deepEqual(names(commander5.actions.uses), ["Bands Directive", "Demoralize", "Sense Your Enemy (again)", "Tactical Mind", "Tag Team", "Tag Team (again)", "Snap Out of It Soldier!"]);
const snap = commander5.actions.uses.find((use) => use.name === "Snap Out of It Soldier!")!;
assert.equal(snap.cost, "Action");
assert.equal(snap.dice, "2 dice");
assert.match(snap.rules, /Mesmerized, Frightened, Paralyzed, and Stunned/, "tapping shows the feature's rules text");
assert.equal(commander5.actions.next?.name, "Commander's Strike", "Commander's level 6 features come next");
assert.ok(!names(commander5.actions.uses).some((name) => name.startsWith("Combat Inspiration")), "Warbringer uses are hidden for a Commander");
const commander6 = classDieUses(hunter({ classId: "warden", subclassId: "commander", level: 6, abilities: wis16 }), "bands");
assert.ok(["Commander's Strike", "Commanding Presence", "Rally"].every((name) => names(commander6.uses).includes(name)));
assert.match(commander6.uses.find((use) => use.name === "Rally")!.rules, /^Rally\./, "a section shows only its own paragraph");
assert.ok(!commander6.uses.find((use) => use.name === "Rally")!.rules.includes("Commanding Presence"));
const warbringer3 = classDieUses(hunter({ classId: "warden", subclassId: "warbringer", level: 3, abilities: wis16 }), "bands");
assert.ok(names(warbringer3.uses).includes("Combat Inspiration: Offense"));
const warden18 = classDieUses(hunter({ classId: "warden", level: 18, abilities: wis16 }), "bands");
assert.ok(warden18.extras.some((extra) => extra.feature === "Superior Directive"), "Superior Directive is an extra recharge at 18");
// Bloodbound: one Blood Frenzy back on a Short Rest; Blood-Drunk path spends it too.
const drunk = classDice(hunter({ classId: "bloodbound", subclassId: "path-of-the-blood-drunk", level: 6, abilities: { str: 16, dex: 10, con: 14, int: 10, wis: 10, cha: 10 } })).find((die) => die.key === "blood-frenzy")!;
assert.equal(drunk.uses, "4 per Long Rest");
assert.equal(drunk.actions.rest, "One on a Short Rest, all on a Long Rest");
assert.ok(["Enter Blood Frenzy", "Sane Mind", "Further Frenzied But Sane", "Embrace the Form"].every((name) => names(drunk.actions.uses).includes(name)));
// Stalker: Cunning Strike spends Sneak Attack dice from level 5.
const stalkerUses = classDieUses(hunter({ classId: "stalker", level: 5 }), "sneak-attack");
assert.ok(names(stalkerUses.uses).includes("Cunning Strike: Trip"));
assert.equal(stalkerUses.uses.find((use) => use.name === "Cunning Strike: Trip")?.dice, "Forgo 1d6");
// Zealot spends Strain on Zealot features, not Rites.
const zealot = classDieUses(hunter({ classId: "deepcaller", subclassId: "hunter-zealot", level: 3 }), "strains");
assert.ok(names(zealot.uses).includes("Patron's Blow") && !names(zealot.uses).includes("Perform a Rite"));
assert.match(zealot.uses.find((use) => use.name === "Patron's Ward")!.rules, /^Patron's Ward/);
assert.ok(!zealot.uses.find((use) => use.name === "Patron's Ward")!.rules.includes("Patron's Step"));
// Battle Master: only recorded maneuvers once any are picked.
const battle = hunter({ classId: "brute", subclassId: "battle-master", level: 3, sheetAutomation: { levelChoices: { "3:maneuver:0": "Riposte", "3:maneuver:1": "Trip Attack", "3:maneuver:2": "Precision Attack" } } as HunterCard["sheetAutomation"] });
assert.deepEqual(names(classDieUses(battle, "superiority").uses).sort(), ["Precision Attack", "Riposte", "Trip Attack"]);
assert.equal(classDice(battle).find((die) => die.key === "superiority")?.uses, "4 per Short or Long Rest");
// Every entry points at a real feature, and every section is found in it.
for (const [key, rules] of Object.entries(CLASS_DIE_RULES)) {
  for (const entry of [...rules.uses, ...rules.recharge]) {
    const text = CLASSES.flatMap((klass) => [...(klass.features ?? []), ...klass.subclasses.flatMap((path) => path.features)]).find((feature) => feature.name === entry.feature)?.text;
    assert.ok(text, `${key}: feature "${entry.feature}" exists`);
    if (entry.section) assert.ok(text.includes(entry.section), `${key}: "${entry.feature}" has a "${entry.section}" section`);
  }
}
assert.equal(featureSection("A. One.\n\nB. Two.", "B."), "B. Two.");

// --- Audit of the table's hunters (anonymised): path and feat riders ---
// Marksman 3+: Deadly Rifleman trains the rifle (1d12, 150/600) [page 60].
const marksman = hunter({ classId: "scout", subclassId: "marksman", level: 5, abilities: { str: 10, dex: 17, con: 14, int: 12, wis: 14, cha: 9 }, feats: ["Sharpshooter"], inventory: [{ itemId: "hunter-rifle", qty: 1 }, { itemId: "pistol", qty: 1 }, { itemId: "shortsword", qty: 1 }], sheetAutomation: { levelChoices: { "3:Hunter's Prey": "Colossus Slayer" } } as HunterCard["sheetAutomation"] });
const trained = byName(marksman, "Hunter Rifle");
assert.equal(trained.damage.text, "1d12 + 3", "Trained Hunter's Rifle deals 1d12");
assert.equal(trained.range, "Range 150/600 ft");
assert.ok(byName(marksman, "Pistol").properties.includes("Light"), "Trained Pistol is Light");
assert.ok(!byName({ ...marksman, inventory: [...(marksman.inventory ?? []), { itemId: "dagger", qty: 1 }] }, "Pistol").riders.some((rider) => rider.label === "Off-hand Attack"), "the off-hand attack is a melee rule");
assert.ok(trained.riders.some((rider) => rider.label === "Colossus Slayer" && rider.value === "+1d8"), "Hunter's Prey: Colossus Slayer adds 1d8");
assert.ok(trained.riders.some((rider) => rider.label === "Sharpshooter"));
assert.ok(!byName(marksman, "Shortsword").riders.some((rider) => rider.label === "Sharpshooter"), "Sharpshooter is ranged only");
assert.equal(byName(hunter({ classId: "scout", level: 5, inventory: [{ itemId: "hunter-rifle", qty: 1 }] }), "Hunter Rifle").damage.text, "1d10 + 2", "an untrained rifle stays 1d10");
assert.deepEqual(attackAction(marksman), { attacks: 2, source: "Extra Attack, level 5" });
assert.equal(attackAction(hunter({ classId: "warden", subclassId: "commander", level: 5 })).attacks, 1);
// Tavern Brawler: Unarmed Strike 1d4 + STR.
assert.equal(byName(hunter({ classId: "bloodbound", level: 5, abilities: { str: 17, dex: 10, con: 17, int: 12, wis: 10, cha: 3 }, feats: ["Tavern Brawler"] }), "Unarmed Strike").damage.text, "1d4 + 3");
// Zealot Whispers: a prepared Level 1 Rite stays at Level 1 and costs no Madness [page 75].
const zealotRites = riteAttacks(hunter({ classId: "deepcaller", subclassId: "hunter-zealot", level: 5, abilities: { str: 8, dex: 10, con: 14, int: 18, wis: 10, cha: 13 }, preparedWhispers: ["eldritch-rebuke"] }));
const rebuke = zealotRites.find((rite) => rite.id === "eldritch-rebuke");
assert.equal(rebuke?.damage.text, "2d10", "a Zealot Whisper can't use Higher-Level Strain");
assert.equal(rebuke?.kind, "Zealot Whisper");
assert.equal(rebuke?.madness, undefined);
const zealotFighter = hunter({ classId: "deepcaller", subclassId: "hunter-zealot", level: 5, abilities: { str: 8, dex: 10, con: 14, int: 18, wis: 10, cha: 13 }, inventory: [{ itemId: "dagger", qty: 1 }] });
assert.equal(byName(zealotFighter, "Dagger").toHit.text, "1d20 + 7", "Eldritch Armament: INT for a proficient weapon");
assert.equal(byName(zealotFighter, "Unarmed Strike").toHit.text, "1d20 + 2", "an Unarmed Strike is not a weapon: STR, not INT");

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
assert.equal(performerMadness("By your words an unknown realm will appear in a 30-foot Cube within range, suffer 5 Madness."), 5);
assert.equal(performerMadness("Each creature within the cube must succeed on a Wisdom saving throw or suffer 6 Madness, suffer 1d8 Mind damage."), undefined, "a failed save's Madness is the target's");
// Rite Madness (DM ruling 2027-01-02): a printed cost replaces the default 2;
// the Truth features waive only the default, never a printed cost.
const int18 = { str: 8, dex: 12, con: 12, int: 18, wis: 10, cha: 10 };
assert.equal(riteAttacks(hunter({ classId: "deepcaller", level: 1, abilities: int18 })).find((rite) => rite.id === "eldritch-rebuke")?.madness, 2, "a Rite with no printed cost costs 2");
assert.equal(rites.find((rite) => rite.id === "eldritch-rebuke")?.madness, undefined, "Vailed Truth waives the default cost of Level 1 Rites");
assert.equal(rites.find((rite) => rite.id === "mindgrab")?.madness, 3, "Endured Truth does not cancel Mindgrab's printed 3");
const sage = riteAttacks(hunter({ classId: "deepcaller", level: 9, abilities: int18 }));
assert.equal(sage.find((rite) => rite.id === "astral-rupture")?.madness, 4, "Accepted Truth does not cancel a printed cost");
assert.equal(sage.find((rite) => rite.id === "unknown-realm")?.madness, 5, "Unknown Realm prints 5, not the target's 6");

// --- Quick actions: Fire spends matching ammunition, Throw moves a weapon out
// of the pack until it is picked up. ---
assert.equal(ammoKind(WEAPON_FACTS["hunter-rifle"]), "Bullet");
assert.equal(ammoKind(WEAPON_FACTS["pistol"]), "Bullet");
assert.equal(ammoKind(WEAPON_FACTS["dagger"]), undefined, "a dagger fires nothing");
const gunner = hunter({ classId: "scout", inventory: [{ itemId: "hunter-rifle", qty: 1 }, { itemId: "silver-bullets", qty: 3 }, { itemId: "bullets", qty: 11 }, { itemId: "rope", qty: 1 }] });
assert.deepEqual(ammoSupply(gunner, WEAPON_FACTS["hunter-rifle"])?.stacks.map(({ id, count }) => [id, count]), [["bullets", 11], ["silver-bullets", 3]],
  "the rifle fires Bullets and Silver Bullets, regular first; rope is not ammunition");
assert.equal(byName(gunner, "Hunter Rifle").supply?.stacks[0].count, 11);
const rifleSupply = ammoSupply(gunner, WEAPON_FACTS["hunter-rifle"])!;
assert.equal(loadedStack(gunner, "hunter-rifle", rifleSupply)?.id, "bullets", "regular Bullets are loaded by default");
assert.equal(rifleSupply.stacks[0].damage, undefined, "plain Bullets add nothing");
assert.equal(rifleSupply.stacks[1].damage?.dice, "4d6", "Silver Bullets carry their extra damage as data");
const silver = { ...gunner, loadedAmmo: withLoadedAmmo(gunner, "hunter-rifle", "silver-bullets") };
assert.equal(loadedStack(silver, "hunter-rifle", rifleSupply)?.id, "silver-bullets", "the chosen ammunition is remembered per weapon");
assert.equal(loadedStack(silver, "pistol", rifleSupply)?.id, "bullets", "another weapon keeps its own choice");
// Standard vs Silver: the damage line follows the loaded round.
const standardRifle = byName(gunner, "Hunter Rifle");
assert.equal(damageSummary(standardRifle), "1d10 + 2 Piercing", "Bullets: the weapon's damage only");
assert.equal(standardRifle.ammoDamage, undefined);
assert.ok(!standardRifle.damage.breakdown?.lines.some((line) => /Silver/.test(line.label)));
const silverRifle = byName(silver, "Hunter Rifle");
assert.equal(silverRifle.damage.text, "1d10 + 2", "the weapon's own roll is unchanged");
assert.equal(damageSummary(silverRifle), "1d10 + 2 Piercing · vs Dreadblood / silver-weak: +4d6 Acid", "Silver Bullets add 4d6 Acid against Dreadbloods and the silver-weak");
const silverLine = silverRifle.damage.breakdown?.lines.find((line) => /Silver Bullets/.test(line.label));
assert.equal(silverLine?.value, "+4d6 Acid", "the breakdown lists the silver damage");
assert.match(silverLine?.label ?? "", /Dreadblood.*its own Acid damage, not doubled.*p\. 123/, "with when it applies and its source");
const twoGuns = { ...silver, inventory: [...silver.inventory, { itemId: "pistol", qty: 1 }] };
assert.equal(damageSummary(byName(twoGuns, "Pistol")), "1d10 + 2 Piercing", "the pistol still has Bullets loaded");
const silverSpent = { ...silver, inventory: silver.inventory.filter((entry) => entry.itemId !== "silver-bullets") };
assert.equal(loadedStack(silverSpent, "hunter-rifle", ammoSupply(silverSpent, WEAPON_FACTS["hunter-rifle"])!)?.id, "bullets", "out of the chosen kind, it falls back to what is left");
const empty = hunter({ classId: "scout", inventory: [{ itemId: "pistol", qty: 1 }] });
const emptySupply = byName(empty, "Pistol").supply;
assert.equal(emptySupply?.stacks.length, 0, "no bullets in the pack");
assert.equal(emptySupply?.defaultId, "bullets", "the add button adds plain Bullets");
assert.equal(byName(gunner, "Hunter Rifle").throwable, false, "a rifle is not thrown");

const knives = hunter({ classId: "stalker", inventory: [{ itemId: "dagger", qty: 2 }, { itemId: "javelin", qty: 1 }], slotAssignments: { dagger: ["hand", null], javelin: ["hand"] } });
assert.equal(byName(knives, "Dagger").throwable, true);
const thrownOnce = { ...knives, ...throwWeapon(knives, "dagger")! };
assert.equal(byName(thrownOnce, "Dagger").qty, 1, "throwing removes one dagger from the pack");
assert.equal(byName(thrownOnce, "Dagger").thrown, 1, "and remembers it was thrown");
assert.ok(totalCarriedWeight(thrownOnce) < totalCarriedWeight(knives), "the thrown dagger no longer weighs on the hunter");
const lastJavelin = { ...thrownOnce, ...throwWeapon(thrownOnce, "javelin")! };
assert.ok(!weaponAttacks(lastJavelin).some((attack) => attack.name === "Javelin"), "the only javelin, thrown, leaves the weapon list");
assert.equal(lastJavelin.slotAssignments?.javelin, undefined, "and leaves the hand");
assert.deepEqual(thrownList(lastJavelin).map(({ id, qty }) => [id, qty]), [["dagger", 1], ["javelin", 1]], "both wait to be picked up");
const undone = { ...lastJavelin, ...pickUpWeapon(lastJavelin, "javelin", 1, ["hand"])! };
assert.deepEqual(undone.slotAssignments?.javelin, ["hand"], "Undo puts the javelin back in the hand");
assert.equal(byName(undone, "Javelin").held, true);
assert.equal(throwWeapon({ ...knives, inventory: [] }, "dagger"), null, "nothing to throw");
const allBack = { ...undone, ...pickUpWeapon(undone, "dagger", 5)! };
assert.equal(byName(allBack, "Dagger").qty, 2, "picking up returns no more than were thrown");
assert.deepEqual(allBack.thrownWeapons, {}, "nothing left on the floor");
assert.equal(pickUpWeapon(allBack, "dagger"), null);

console.log("hunter attacks: ok");

// --- Weapon Mastery, stated on every weapon ---
{
  const { masteryAllowance, masterySummary, weaponMasteryStatus } = await import("../src/features/hunter/lib/weaponMastery");
  const scoutM = hunter({ classId: "scout", level: 3, inventory: [{ itemId: "hunter-rifle", qty: 1 }, { itemId: "dagger", qty: 1 }],
    sheetAutomation: { version: 3, classSkills: [], weaponMasteries: ["Hunter Rifle"] } });
  assert.equal(masteryAllowance(scoutM).count, 2, "Scout Weapon Mastery: two kinds (page 63)");
  assert.equal(masterySummary(scoutM).text, "Hunter Rifle (Slow) · 1 of 2");
  assert.equal(masterySummary(scoutM).open, 1, "one choice left to make");
  const rifleM = byName(scoutM, "Hunter Rifle").masteryStatus!;
  assert.equal(rifleM.mastered, true);
  assert.equal(rifleM.property, "Slow");
  assert.equal(rifleM.breakdown.total, "Slow ✓");
  assert.ok(rifleM.breakdown.lines.some((line) => /Scout Weapon Mastery \(level 1\)/.test(line.label) && line.value === "2 kinds"));
  assert.ok(rifleM.breakdown.lines.some((line) => line.value === "1 of 2"), "slots used");
  const daggerM = byName(scoutM, "Dagger").masteryStatus!;
  assert.equal(daggerM.mastered, false, "a weapon not chosen has no mastery");
  assert.equal(daggerM.property, "Nick");
  assert.equal(daggerM.breakdown.total, "No mastery");
  assert.equal(byName(scoutM, "Unarmed Strike").masteryStatus, undefined, "no mastery row for an Unarmed Strike");
  // Classes without it, or not yet.
  const caller = hunter({ classId: "deepcaller", level: 5 });
  assert.equal(masterySummary(caller).text, "Your class has no Weapon Mastery");
  assert.equal(masterySummary(hunter({ classId: "stalker", level: 1 })).text, "Stalker gains Weapon Mastery at level 2");
  assert.equal(masteryAllowance(hunter({ classId: "brute", level: 4 })).count, 4, "Brute: the table's Weapon Mastery column");
  // The Weapon Master feat adds one kind, even for a class without the feature.
  assert.equal(masteryAllowance({ ...caller, feats: ["Weapon Master"] }).count, 1, "Weapon Master feat: one kind");
  assert.equal(weaponMasteryStatus(caller, "Dagger", WEAPON_FACTS["dagger"]).mastered, false);
  // The badge beside "Proficient ✓", on cards, item rows and the training list.
  const { masteryBadge } = await import("../src/features/hunter/lib/weaponMastery");
  const { weaponTag } = await import("../src/features/hunter/lib/weaponTrainingList");
  assert.equal(masteryBadge(true, "Slow"), "Mastery: Slow ✓");
  assert.equal(masteryBadge(false, "Nick"), "No mastery");
  assert.deepEqual(weaponTag(scoutM, "hunter-rifle")?.mastery, { mastered: true, property: "Slow", label: "Mastery: Slow ✓" });
  assert.equal(weaponTag(scoutM, "dagger")?.mastery.label, "No mastery");
  assert.equal(weaponTag(scoutM, "rope"), null, "not a weapon");
}
