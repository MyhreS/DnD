// "What is it?" sheets for Blood Tinge, Not Tonight!, Favors, Sleepless and
// Transformation level: every section has text (so a renamed Players Card row
// or class feature fails here) and the current value is shown.
import { strict as assert } from "node:assert";
import { emptySheetCard } from "../src/lib/character";
import { featuresMentioning, resourceExplanation, type ResourceKey } from "../src/features/hunter/lib/resourceExplanations";
import type { HunterCard } from "../src/types";

const base = emptySheetCard({ ownerUid: "test", email: "test@example.com", displayName: "Tester" });
const hunter = (patch: Partial<HunterCard>): HunterCard => ({ ...base, level: 1, classId: "brute", ...patch });

for (const key of ["bloodTinge", "notTonight", "favors", "sleepless", "transformation"] as ResourceKey[]) {
  const sheet = resourceExplanation(hunter({}), key);
  assert.ok(sheet.summary, `${key} has a summary`);
  for (const section of sheet.sections ?? []) assert.ok(section.text.trim(), `${key} · ${section.heading} has text`);
}

assert.equal(resourceExplanation(hunter({ bloodTinge: true }), "bloodTinge").total, "Held (1)");
assert.equal(resourceExplanation(hunter({ bloodTinge: false }), "bloodTinge").total, "None");
assert.equal(resourceExplanation(hunter({ favors: 1 }), "favors").total, "1 of 2");
assert.equal(resourceExplanation(hunter({ sleeplessCounter: 7 }), "sleepless").total, "7");

// Class features that grant Blood Tinge, found in the class data.
const names = featuresMentioning(hunter({}), "Blood Tinge").map((entry) => entry.name);
assert.ok(names.includes("Ferocious Warrior"), names.join(", "));
assert.ok(names.includes("Band Commander: Commanding Presence"), names.join(", "));
const champion = featuresMentioning(hunter({ level: 10, subclassId: "champion" }), "Blood Tinge").find((entry) => entry.name === "Ferocious Warrior");
assert.equal(champion?.yours, true);
assert.equal(featuresMentioning(hunter({ level: 9, subclassId: "champion" }), "Blood Tinge").find((entry) => entry.name === "Ferocious Warrior")?.yours, false);
console.log("resource explanations ok");
