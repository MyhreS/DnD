/**
 * Unit coverage for the Beta V4.0 character migration. Pure: only `planV4`
 * and `renderV4Report` are imported; nothing touches Firestore.
 */
import { strict as assert } from "node:assert";
import { planV4, renderV4Report, V3_STRAINS } from "./migrate-v4-characters";

type Raw = Record<string, unknown>;

const OLD_SLICK = "Blood-Slick Coat. The first time you're hit by a melee attack after rolling initiative, reduce the damage by your Proficiency Bonus.";
const NEW_SLICK = "Blood-Slick Coat. The first time in each combat that a melee attack hits you, reduce its damage by your Proficiency Bonus.";

function card(overrides: Raw = {}): Raw {
  return {
    ownerUid: "uid-1",
    name: "Fixture",
    classId: "deepcaller",
    subclassId: null,
    level: 5,
    lastSeenLevel: 5,
    abilities: { str: 10, dex: 12, con: 12, int: 16, wis: 12, cha: 8 },
    baseAbilities: { str: 10, dex: 12, con: 12, int: 16, wis: 12, cha: 8 },
    skillProficiencies: [],
    feats: [],
    inventory: [],
    sheet: {},
    notes: "",
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  };
}

/** Apply a plan's dotted `sheet.*` patch the way Firestore `update` would. */
function applied(data: Raw, patch: Record<string, string>): Raw {
  const sheet = { ...(data.sheet as Raw) };
  for (const [key, value] of Object.entries(patch)) sheet[key.replace(/^sheet\./, "")] = value;
  return { ...data, sheet };
}

assert.equal(V3_STRAINS.length, 20);

// A full V3 pool (3 of 3 at level 5) rises to the V4.0 allowance of 4.
const full = card({ sheet: { strainCur: "3", strainMax: "3" } });
const fullPlan = planV4("full", full);
assert.deepEqual(fullPlan.patch["sheet.strainCur"], "4", "a full pool rises with the allowance");
assert.equal(fullPlan.patch["sheet.strainMax"], "4", "the stored allowance is refreshed");
assert.deepEqual(planV4("full", applied(full, fullPlan.patch)).changes, [], "a second run changes nothing");

// A spent pool keeps its value; a rest refills it under the new table.
const spent = planV4("spent", card({ sheet: { strainCur: "2", strainMax: "3" } }));
assert.equal(spent.patch["sheet.strainCur"], undefined, "a spent pool is not raised");
assert.equal(spent.patch["sheet.strainMax"], "4");
assert.ok(spent.notes.some((note) => note.includes("not a full pool")));

// A hand-set value is never touched.
const pinned = planV4("pinned", card({ sheet: { strainCur: "3", strainMax: "3" }, sheetAutomation: { version: 3, classSkills: [], manualOverrides: ["strainCur"] } }));
assert.equal(pinned.patch["sheet.strainCur"], undefined, "a pinned strainCur is left alone");
assert.ok(pinned.notes.some((note) => note.includes("set by hand")));

// Without a stored allowance the doc may already be on the new table: never raise.
const noMax = planV4("no-max", card({ sheet: { strainCur: "3" } }));
assert.equal(noMax.patch["sheet.strainCur"], undefined, "no stored allowance, no raise");

// Unset strainCur already defaults to the new allowance.
assert.deepEqual(planV4("unset", card()).changes, [], "an empty sheet needs nothing");

// Non-Deepcallers never get Strain changes.
assert.equal(planV4("scout", card({ classId: "scout", subclassId: null, sheet: { strainCur: "3", strainMax: "3" } })).patch["sheet.strainCur"], undefined);

// Pinned armor text: only the V3 Blood-Slick sentence is replaced.
const special = `${OLD_SLICK}\nMy own note.`;
const pinnedText = planV4("text", card({ classId: "scout", sheet: { special }, sheetAutomation: { version: 3, classSkills: [], manualOverrides: ["special"] } }));
assert.equal(pinnedText.patch["sheet.special"], `${NEW_SLICK}\nMy own note.`, "pinned text keeps the player's own words");
assert.deepEqual(planV4("text", applied(card({ classId: "scout", sheet: { special }, sheetAutomation: { version: 3, classSkills: [], manualOverrides: ["special"] } }), pinnedText.patch)).changes, [], "pinned text rerun is a no-op");

// Stale derived features text is refreshed with the V4.0 wording.
const stale = planV4("stale", card({ sheet: { features1: "Braced Mind — old text" } }));
assert.match(stale.patch["sheet.features1"] ?? "", /Suffer 3 Madness per Strain regained/);

assert.match(renderV4Report([fullPlan, spent], false), /dry run[\s\S]*strainCur:\s+before: 3\s+after: {2}4/);
console.log("V4.0 character migration tests passed.");
