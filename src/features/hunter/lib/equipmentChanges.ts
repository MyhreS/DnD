import { STORAGE_BY_ITEM_ID } from "@/data/storage";
import { maxAddonPieces, studdedAddonIdsOf } from "@/lib/character";
import { armorFor } from "@/lib/customItems";
import { MAX_UNITS_PER_ENTRY } from "@/lib/slots";
import type { ExtraSubcategory, HunterCard, SlotAssignment } from "@/types";
import { mergeInventory } from "./mergeInventory";

export type SlotReplacement = { id: string; index: number; storage?: false } | { id: string; storage: true };
export type ArmorTarget =
  | { kind: "main" }
  | { kind: "addon"; index: number }
  | { kind: "extra"; subcategory: ExtraSubcategory };

export type GearTarget = { kind: "gear"; target: SlotAssignment; replace?: SlotReplacement };
export type EquipmentChange =
  | (ArmorTarget & { id: string })
  | (GearTarget & { id: string; index?: number })
  | { kind: "storage"; id: string; replace?: SlotReplacement }
  | { kind: "studs"; id: string };

type Assignments = NonNullable<HunterCard["slotAssignments"]>;

// Preserve copy numbers when adding items. If a smaller stack would lose
// a placed copy, use an unassigned copy first and keep the occupied slot.
export function resizeAssignments(slots: Array<SlotAssignment | null>, quantity: number) {
  const next = slots.slice(0, quantity);
  let empty = 0;
  for (const slot of slots.slice(quantity)) {
    if (!slot) continue;
    while (empty < next.length && next[empty]) empty++;
    if (empty === next.length) break;
    next[empty++] = slot;
  }
  while (next.length && !next.at(-1)) next.pop();
  return next;
}

function trimSlots(entries: Assignments, clear: (id: string, slot: SlotAssignment | null, index: number) => boolean) {
  const result: Assignments = {};
  for (const [id, slots] of Object.entries(entries)) {
    const next = Array.from(slots, (slot, index) => clear(id, slot, index) ? null : slot ?? null);
    while (next.length && !next.at(-1)) next.pop();
    if (next.length) result[id] = next;
  }
  return result;
}

/** Free a specific copy, or return a container to the pack with its contents unassigned. */
export function slotStateWithout(card: HunterCard, replace?: SlotReplacement) {
  const equipped = card.equippedStorageIds ?? [];
  const inventory = card.inventory ?? [];
  return {
    inventory: replace?.storage ? mergeInventory(inventory, [{ itemId: replace.id, qty: 1 }]) : inventory,
    equippedStorageIds: replace?.storage ? equipped.filter(id => id !== replace.id) : equipped,
    slotAssignments: trimSlots(card.slotAssignments ?? {}, (id, slot, index) => replace?.storage
      ? !!slot?.startsWith(`storage:${replace.id}:`)
      : id === replace?.id && index === replace.index),
  };
}

function changeStorage(card: HunterCard, id: string, replace?: SlotReplacement) {
  const base = slotStateWithout(card, replace);
  const equipped = base.equippedStorageIds;
  const removing = equipped.includes(id);
  const location = removing ? undefined : STORAGE_BY_ITEM_ID[id]?.requires?.location;
  const displaced = removing ? [id] : equipped.filter(other =>
    location && STORAGE_BY_ITEM_ID[other]?.requires?.location === location);
  return {
    equippedStorageIds: [...equipped.filter(entry => !displaced.includes(entry)), ...removing ? [] : [id]],
    inventory: mergeInventory(base.inventory, [
      ...displaced.map(itemId => ({ itemId, qty: 1 })),
      ...removing ? [] : [{ itemId: id, qty: -1 }],
    ]),
    slotAssignments: trimSlots(base.slotAssignments, (item, slot) => item === id || displaced.includes(item)
      || slot === location || displaced.some(storage => slot?.startsWith(`storage:${storage}:`))),
  };
}

/** Both inspection and equip use this same transaction. Only the provider writes the patch. */
export function equipmentPatch(card: HunterCard, change: EquipmentChange): Partial<HunterCard> {
  const { id } = change;
  const addons = card.addonArmorIds ?? [];
  const studs = studdedAddonIdsOf(card);
  switch (change.kind) {
    case "main": {
      const addonArmorIds = addons.slice(0, maxAddonPieces(id || null, card.customItems));
      return {
        mainArmorId: id || null, addonArmorIds,
        studdedAddonIds: studs.filter(entry => addonArmorIds.includes(entry)),
      };
    }
    case "addon": {
      const limit = maxAddonPieces(card.mainArmorId, card.customItems);
      if (change.index < 0 || change.index >= limit || (id && addons.includes(id))) return {};
      const addonArmorIds = [...addons];
      addonArmorIds.splice(change.index, 1, ...id ? [id] : []);
      return { addonArmorIds, studdedAddonIds: studs.filter(entry => addonArmorIds.includes(entry)) };
    }
    case "extra": {
      const kept = (card.extraArmorIds ?? []).filter(entry => armorFor(card, entry)?.subcategory !== change.subcategory);
      return { extraArmorIds: id ? [...kept, id] : kept };
    }
    case "studs":
      if (!addons.includes(id)) return {};
      return { studdedAddonIds: studs.includes(id) ? studs.filter(entry => entry !== id) : [...studs, id] };
    case "storage":
      return changeStorage(card, id, change.replace);
    case "gear": {
      const base = slotStateWithout(card, change.replace);
      if (!id) return base;
      const qty = base.inventory.find(entry => entry.itemId === id)?.qty ?? 0;
      const index = change.index ?? qty;
      if (index < 0 || index >= MAX_UNITS_PER_ENTRY || (change.index != null && index >= qty)) return {};
      const assignments = [...(base.slotAssignments[id] ?? [])];
      while (assignments.length < index) assignments.push(null);
      assignments[index] = change.target;
      return {
        inventory: change.index == null ? mergeInventory(base.inventory, [{ itemId: id, qty: 1 }]) : base.inventory,
        equippedStorageIds: base.equippedStorageIds,
        slotAssignments: { ...base.slotAssignments, [id]: assignments },
      };
    }
  }
}
