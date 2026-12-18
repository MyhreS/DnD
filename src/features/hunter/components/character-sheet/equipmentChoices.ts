import { ARMOR } from "@/data/armor";
import { ITEM_BY_ID } from "@/data/items";
import { STORAGE_BY_ITEM_ID, STORAGE_DEFS } from "@/data/storage";
import { armorFor, itemFor } from "@/lib/customItems";
import type { HunterCard, Item } from "@/types";
import { slotStateWithout, type EquipmentChange, type GearTarget } from "../../lib/equipmentChanges";
import { availableUnitsFor, carryingUnits, catalogueItemsForTarget, unitLabel } from "./characterSheetCarrying";
import type { UniquePickerConfig } from "./CharacterSheetUniquePickerForm";
import type { EquipmentSlot } from "./equipmentSlots";

export interface EquipmentChoice {
  key: string;
  source: "Equipped" | "In pack" | "Unique" | "Catalogue";
  item: Item;
  name: string;
  change: EquipmentChange;
}

function entry(item: Item, source: EquipmentChoice["source"], change: EquipmentChange, name = item.name): EquipmentChoice {
  const suffix = change.kind === "gear" ? change.index ?? "" : "";
  return { key: [source, item.id, suffix].join(":"), source, item, name, change };
}

function gearChoices(card: HunterCard, slot: GearTarget, owned: Set<string>) {
  const { target, replace } = slot;
  const freed = { ...card, ...slotStateWithout(card, replace) };
  const units = carryingUnits(freed);
  const inPack: EquipmentChoice[] = [];
  const catalogue: EquipmentChoice[] = [];
  for (const def of STORAGE_DEFS) {
    if (def.gives.location !== target || card.equippedStorageIds?.includes(def.itemId)) continue;
    const item = ITEM_BY_ID[def.itemId];
    const found = owned.has(item.id);
    (found ? inPack : catalogue).push(entry(item, found ? "In pack" : "Catalogue", { kind: "storage", id: item.id, replace }));
  }
  for (const unit of availableUnitsFor(freed, units, target)) {
    if (replace && !replace.storage && unit.index === replace.index && unit.item.id === replace.id) continue;
    const change = { ...slot, id: unit.item.id, index: unit.index };
    inPack.push(entry(unit.item, "In pack", change, unitLabel(unit, units)));
  }
  for (const item of catalogueItemsForTarget(freed, target)) {
    catalogue.push(entry(item, "Catalogue", { ...slot, id: item.id }));
  }
  return [...inPack, ...catalogue];
}

export function equipmentChoices(card: HunterCard, slot: EquipmentSlot, readOnly: boolean) {
  const { target, item } = slot;
  const current = item ? [entry(item, "Equipped", { ...target, id: "" }, slot.name)] : [];
  if (readOnly) return current;
  const owned = new Set(card.inventory?.filter(line => line.qty > 0).map(line => line.itemId));
  if (target.kind === "gear") return [...current, ...gearChoices(card, target, owned)];
  const custom = (card.customItems ?? []).flatMap(found => armorFor(card, found.id) ?? []);
  const inPack: EquipmentChoice[] = [];
  const catalogue: EquipmentChoice[] = [];
  for (const piece of [...ARMOR, ...custom]) {
    if (piece.id === item?.id || (piece.unique && !owned.has(piece.id) && !custom.includes(piece))) continue;
    if (target.kind === "main" && piece.category !== "Main Armor") continue;
    if (target.kind === "extra" && (piece.category !== "Extra" || piece.subcategory !== target.subcategory)) continue;
    if (target.kind === "addon" && (piece.category !== "Add-on Armor" || card.addonArmorIds?.includes(piece.id))) continue;
    const candidate = itemFor(card, piece.id);
    if (!candidate) continue;
    const source = owned.has(piece.id) ? "In pack" : piece.unique ? "Unique" : "Catalogue";
    (source === "Catalogue" ? catalogue : inPack).push(entry(candidate, source, { ...target, id: piece.id }));
  }
  return [...current, ...inPack, ...catalogue];
}

export function uniqueConfig(card: HunterCard, slot: EquipmentSlot): UniquePickerConfig | undefined {
  const { target } = slot;
  switch (target.kind) {
    case "main": return { kind: "armor", armorCategory: "Main Armor" };
    case "addon": return { kind: "armor", armorCategory: "Add-on Armor", addonIndex: target.index };
    case "extra": return { kind: "armor", armorCategory: "Extra", armorSubcategory: target.subcategory };
    case "gear": {
      if (target.target === "ankle") return undefined;
      const base = slotStateWithout(card, target.replace);
      const bothHands = target.target === "hand" && !Object.values(base.slotAssignments).some(slots => slots.includes("hand"));
      const storage = STORAGE_BY_ITEM_ID[target.target.split(":")[1]];
      return { ...target, carry: bothHands ? "Either" : "Significant", allowedBaseIds: storage?.gives.only };
    }
  }
}
