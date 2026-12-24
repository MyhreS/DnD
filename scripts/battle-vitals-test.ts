import assert from "node:assert/strict";
import { battleLimits, changeHunter, validBattleAction } from "../functions/src/battleVitals";
import { BACKGROUNDS } from "../src/data/backgrounds";
import { CLASSES } from "../src/data/classes";
import { characterVitals } from "../src/features/hunter/lib/papersheet";
import { emptyCard, normalizeCard } from "../src/lib/character";
import type { HunterCard } from "../src/types";

// A DM's heal must stop at exactly the number the player sees, including
// old paper sheets, level 20 class features and background feats.
const base = emptyCard({ ownerUid: "sample", email: "sample@example.test", displayName: "Sample" });
let cases = 0;
function compare(card: HunterCard) {
  const display = characterVitals(normalizeCard(card));
  const limits = battleLimits(card);
  const name = [card.classId, card.subclassId, card.level, card.backgroundId].join(" ");
  assert.equal(limits.hp, display.hpMax, name + " HP");
  assert.equal(limits.sanity, display.sanityMax, name + " Sanity");
  assert.equal(changeHunter(card, "heal", 9999, 1)?.card.currentHp, display.hpMax, name + " healed");
  cases++;
}
for (const klass of CLASSES) {
  for (const path of [null, ...klass.subclasses.map(s => s.id)]) {
    for (const level of [1, 3, 8, 19, 20]) {
      for (const con of [5, 14, 23]) {
        compare({ ...base, classId: klass.id, subclassId: path, level, currentHp: 1,
          abilities: { ...base.abilities, con, wis: con }, feats: level >= 19 ? ["Tough", "Boon of Fortitude"] : [] });
      }
    }
  }
}
for (const b of BACKGROUNDS) compare({ ...base, classId: "scout", level: 4, currentHp: 1, backgroundId: b.id });
compare({ ...base, classId: "scout", level: 4, currentHp: 1, abilities: undefined,
  sheetAutomation: { backgroundBonuses: { con: 2 }, levelAbilityBonuses: { 4: { wis: 2 } } } } as unknown as HunterCard);
compare({ ...base, sheet: { hpCur: "1", hpMax: "33", sanityMax: "11" } });

const legacy = { sheet: { hpCur: "12", hpMax: "33", hpTemp: "4", sanityMax: "11", sanityCur: "5" } };
assert.deepEqual(changeHunter(legacy, "damage", 3, 1), { card: {}, sheet: { hpTemp: "1" } });
assert.equal(changeHunter(legacy, "temporary", 2, 1)?.sheet.hpTemp, "4");
assert.equal(changeHunter(legacy, "temporary", 0, 1)?.sheet.hpTemp, "0");
assert.equal(changeHunter(legacy, "removeMadness", 1, 1)?.card.madness, 5);
assert.equal(changeHunter(legacy, "removeMadness", 100, 1)?.card.madness, 0);
assert.equal(changeHunter({ ...legacy, insaneQuirkId: "test", madness: 11 }, "removeMadness", 1, 1)?.card.insaneQuirkId, "");
const down = changeHunter(legacy, "damage", 21, 1)!;
assert.deepEqual([down.card.currentHp, down.sheet.hpCur, down.sheet.hpTemp, down.overflow], [0, "0", "0", -5]);
const saved = changeHunter({ ...legacy, notTonight: true }, "damage", 25, 2)!;
assert.deepEqual([saved.card.currentHp, saved.card.notTonight, saved.bloodTingeRound], [1, false, 2]);
assert.equal(changeHunter(legacy, "damage", 9, 2, 2)?.card.smellingBlood, undefined);
assert.equal(changeHunter(legacy, "damage", 9, 3, 2)?.card.smellingBlood, true);
assert.equal(changeHunter({}, "damage", 1, 1), null);
assert.equal(validBattleAction("writeSheet", 1), false);
for (const n of [0, -1, NaN, 10000, 1.5, Infinity]) assert(!validBattleAction("damage", n));
console.log("DM battle limits agree with " + cases + " Hunter sheets. Temporary HP, Madness and overkill passed.");
