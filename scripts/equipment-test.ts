import assert from "node:assert/strict";
import { emptySheetCard, normalizeCard, studdedAddonIdsOf } from "../src/lib/character";
import { resolvePack, totalCarriedWeight } from "../src/lib/inventory";
import { inventoryLines } from "../src/features/hunter/components/appsheet/inventoryLines";
import { computeSlots } from "../src/lib/slots";
import { automationFor } from "../src/features/hunter/lib/characterAutomation";
import { equipmentPatch, resizeAssignments, type EquipmentChange } from "../src/features/hunter/lib/equipmentChanges";
import { equipmentSections, findSlot } from "../src/features/hunter/components/character-sheet/equipmentSlots";
import { equipmentChoices, uniqueConfig } from "../src/features/hunter/components/character-sheet/equipmentChoices";
import type { HunterCard } from "../src/types";

const base = emptySheetCard({ ownerUid: "preview", displayName: "Sample", email: "preview@example.com" });
const preview = (card: HunterCard, change: EquipmentChange) => ({ ...card, ...equipmentPatch(card, change) });
const slot = (card: HunterCard, key: string) => findSlot(equipmentSections(card).flatMap(group => group.slots), key);
const options = (card: HunterCard, key: string) => equipmentChoices(card, slot(card, key), false);

const pieces = ["full-leather-cuirass", "leather-vambrace-right", "leather-vambrace-left",
  "leather-pauldron-left", "leather-pauldron-right", "under-layer-leather-jerkin"];
const armored = { ...base, mainArmorId: "hunter-leather-jacket", addonArmorIds: pieces, studdedAddonIds: pieces };
const compare = preview(armored, { kind: "main", id: "hunter-leather-coat" });
assert.equal(armored.mainArmorId, "hunter-leather-jacket");
assert.equal(armored.addonArmorIds.length, 6, "Comparing must leave the hunter untouched");
assert.deepEqual(compare.addonArmorIds, pieces.slice(0, 5));
assert.deepEqual(studdedAddonIdsOf(compare), pieces.slice(0, 5));
const changed = preview(compare, { kind: "addon", index: 1, id: pieces[5] });
assert.equal(changed.addonArmorIds?.[1], pieces[5]);
assert.deepEqual(studdedAddonIdsOf(changed), [pieces[0], pieces[2], pieces[3], pieces[4]]);
assert.equal(options(armored, "addon-0").length, 1, "No duplicate add-ons");
assert.equal(equipmentChoices(armored, slot(armored, "main"), true).length, 1, "No catalogue for the DM");

assert.deepEqual(resizeAssignments([null, "hip"], 3), [null, "hip"], "Adding a third copy leaves copy two at the hip");
assert.deepEqual(resizeAssignments([null, "hip", "hand"], 2), ["hand", "hip"], "Keep both placements when a loose copy can be removed");
assert.deepEqual(resizeAssignments([null, "back"], 0), []);
assert.deepEqual(resizeAssignments(["back", "hip"], 1), ["back"]);

const coat = "hunter-leather-coat";
const one = { ...base, inventory: [{ itemId: coat, qty: 1 }], mainArmorId: coat };
assert.equal(resolvePack(one).length, 0, "A worn purchase cannot also be loose in the pack");
assert.equal(inventoryLines(one).lines.filter(line => line.item.id === coat).length, 1);
const two = { ...one, inventory: [{ itemId: coat, qty: 2 }] };
assert.equal(resolvePack(two)[0].qty, 1, "One spare stays in the pack");
assert.equal(totalCarriedWeight(two) - totalCarriedWeight(one), 7, "The spare coat contributes to load");
assert.equal(totalCarriedWeight(two), totalCarriedWeight(preview(two, { kind: "main", id: "" })));
assert.equal(automationFor(two).fields.weight, totalCarriedWeight(two) + " lb");

const custom: HunterCard = {
  ...base,
  customItems: [{ id: "found-coif", name: "Lost coif", category: "Armor", armorCategory: "Extra",
    armorSubcategory: "Head Gear", carry: "Significant", source: "found", weightLb: 1, unique: true, acValue: 0 }],
};
const coif = options(custom, "Head Gear").find(option => option.item.id === "found-coif")!;
const dressed = preview(custom, coif.change);
const reloaded = normalizeCard(JSON.parse(JSON.stringify(dressed)));
assert.deepEqual(reloaded.extraArmorIds, ["found-coif"], "The worn extra survives a saved-card reload");
assert.equal(automationFor(reloaded).fields.headGear, "Lost coif");
assert.deepEqual(normalizeCard({ ...dressed, extraArmorIds: ["found-coif", "tricorn", "absent"] }).extraArmorIds,
  ["found-coif"], "Keep exactly one known piece in the head slot");
const removed = preview(dressed, options(dressed, "Head Gear")[0].change);
assert.ok(options(removed, "Head Gear").some(option => option.item.id === "found-coif"));
assert.equal(options(base, "Robe").length, 0, "A unique class garment requires ownership");

const equipped: HunterCard = {
  ...base, equippedStorageIds: ["backpack"],
  inventory: [{ itemId: "dagger", qty: 3 }, { itemId: "carrying-harness", qty: 1 }],
  slotAssignments: { dagger: ["storage:backpack:1", null, "hand"] },
};
const large = { ...equipped, inventory: [{ itemId: "dagger", qty: 10_000_000 }] };
assert.equal(inventoryLines(large).loose, 9_999_998, "Large stacks keep their real count without expanding every copy");
assert.equal(computeSlots(large).placements.dagger.find(row => row.label === "Unassigned")?.count, 9_999_998);
assert.deepEqual(equipmentPatch(large, { kind: "gear", target: "hip", id: "dagger" }), {});
assert.equal(options(large, "hip").filter(choice => choice.item.id === "dagger" && choice.source === "Catalogue").length, 0);

const move = options(equipped, "storage:backpack:2").find(option => option.source === "In pack" && option.item.id === "dagger")!;
const stowed = preview(equipped, move.change);
assert.deepEqual(stowed.inventory, equipped.inventory, "Stowing a copy must not mint an item");
assert.equal(equipped.slotAssignments?.dagger[1], null);
assert.equal(computeSlots(stowed).placedAssignments.dagger[1], "storage:backpack:2");
assert.equal(uniqueConfig(stowed, slot(stowed, "hand-2"))?.kind, "gear");
const secondHand = uniqueConfig(stowed, slot(stowed, "hand-2"));
assert.ok(secondHand?.kind === "gear" && secondHand.carry === "Significant", "No oversized custom gear in the second hand");
const swap = options(stowed, "back").find(option => option.item.id === "carrying-harness")!;
assert.equal(swap.source, "In pack");
const exchanged = preview(stowed, swap.change);
assert.deepEqual(exchanged.slotAssignments, { dagger: [null, null, "hand"] });
assert.deepEqual(exchanged.equippedStorageIds, ["carrying-harness"]);
assert.deepEqual(exchanged.inventory, [{ itemId: "dagger", qty: 3 }, { itemId: "backpack", qty: 1 }]);
const withNew = preview(exchanged, { kind: "gear", id: "dagger", target: "storage:carrying-harness:2" });
assert.equal(withNew.inventory?.[0].qty, 4, "Only a catalogue selection creates a new copy");
assert.equal(withNew.slotAssignments?.dagger[3], "storage:carrying-harness:2");
const holster = preview(base, { kind: "storage", id: "ankle-holster" });
const fits = options(holster, "storage:ankle-holster:1");
assert.deepEqual(fits.map(option => option.item.id).sort(), ["dagger", "pistol"]);
console.log("Equipment previews, custom garments, studs, storage and individual item copies passed.");
