import type { BloodvialPurity, HunterCard } from "@/types";
import { BLOODVIAL_PURITY_BY_ID } from "@/data/bloodvial";
import { resolvePack, type ResolvedEntry } from "@/lib/inventory";
import { computeSlots } from "@/lib/slots";
import { wornEquipment } from "../../lib/inventoryPlacement";

export interface InventoryLine extends ResolvedEntry {
  id: string;
  title: string;
  worn?: string;
  where: string[];
  unassigned?: number;
}

export function lineId(id: string, purity?: BloodvialPurity, worn = false) {
  if (worn) return "worn:" + id;
  return purity ? id + "#" + purity : id;
}

export function inventoryLines(card: HunterCard) {
  const slots = computeSlots(card);
  const contents: InventoryLine[] = resolvePack(card).map(({ item, qty, purity }) => ({
    id: lineId(item.id, purity),
    title: item.name + (purity ? " · " + BLOODVIAL_PURITY_BY_ID[purity].name : ""),
    item, qty, purity,
    unassigned: slots.unstowed.find(entry => entry.itemId === item.id)?.count,
    where: (slots.placements[item.id] ?? []).map(({ label, count }) => (count < qty ? count + " × " : "") + label),
  }));
  const worn: InventoryLine[] = wornEquipment(card).map(({ item, label }) => ({
    id: lineId(item.id, undefined, true), title: item.name, item, qty: 1, worn: label, where: [label],
  }));
  return { lines: [...contents, ...worn], loose: slots.unstowed.reduce((total, entry) => total + entry.count, 0) };
}
