// Pure helpers for a hunter's inventory: resolving catalog items, grouping by
// carry significance, total weight, and the established carry-condition rule.

import type { BloodvialPurity, HunterCard, Item } from "@/types";
import { BLOODVIAL_ITEM_ID, bloodvialPurityOf } from "@/data/bloodvial";
import { ITEM_BY_ID } from "@/data/items";
import { wornArmorWeight } from "@/lib/character";
import { itemFor } from "@/lib/customItems";

export interface ResolvedEntry {
  item: Item;
  qty: number;
  /** Bloodvial lines only: each purity is its own line. */
  purity?: BloodvialPurity;
}

/** Resolve a card's inventory entries to catalog items, dropping unknown ids,
 *  sorted by category then name. */
export function resolveInventory(
  card: Pick<HunterCard, "inventory" | "customItems">,
): ResolvedEntry[] {
  const resolved: ResolvedEntry[] = [];
  for (const entry of card.inventory ?? []) {
    if (entry.qty <= 0) continue;
    const item = itemFor(card, entry.itemId);
    if (!item) continue;
    resolved.push(entry.itemId === BLOODVIAL_ITEM_ID ? { item, qty: entry.qty, purity: bloodvialPurityOf(entry) } : { item, qty: entry.qty });
  }
  return resolved.sort(
    (a, b) =>
      a.item.category.localeCompare(b.item.category) ||
      a.item.name.localeCompare(b.item.name) ||
      (a.purity ?? "").localeCompare(b.purity ?? ""),
  );
}

/** A purchased piece or starting garment can stay in inventory as proof
 * of ownership while it is worn. Only one copy is on the Hunter. */
export function resolvePack(
  card: Pick<HunterCard, "inventory" | "customItems" | "mainArmorId" | "addonArmorIds" | "extraArmorIds">,
): ResolvedEntry[] {
  const worn = new Set([card.mainArmorId, ...(card.addonArmorIds ?? []), ...(card.extraArmorIds ?? [])]);
  return resolveInventory(card).flatMap(line => {
    if (!worn.delete(line.item.id)) return [line];
    return line.qty > 1 ? [{ ...line, qty: line.qty - 1 }] : [];
  });
}

/** Total carried weight in lb (sum of weightLb * qty), rounded to 1 decimal. */
export function totalWeight(entries: ResolvedEntry[]): number {
  const sum = entries.reduce((acc, e) => acc + e.item.weightLb * e.qty, 0);
  return Math.round(sum * 10) / 10;
}

/** A card's WORN storage items (equippedStorageIds), resolved to catalog
 * items, dropping unknown ids. */
export function resolveStorage(
  card: Pick<HunterCard, "equippedStorageIds">,
): Item[] {
  return (card.equippedStorageIds ?? [])
    .map((id) => ITEM_BY_ID[id])
    .filter((i): i is Item => !!i);
}

/** core-rulebook.txt: "Fifty coins weigh one pound." */
export const COINS_PER_LB = 50;

/** Weight of the hunter's gold, in pounds (50 coins = 1 lb). */
export function coinWeight(card: Pick<HunterCard, "coins">): number {
  return Math.round(((card.coins ?? 0) / COINS_PER_LB) * 10) / 10;
}

/** EVERYTHING carried: inventory + worn armor (including studs)
 * + worn storage items + coins (50 to the pound). */
export function totalCarriedWeight(
  card: Pick<
    HunterCard,
    | "inventory"
    | "equippedStorageIds"
    | "mainArmorId"
    | "addonArmorIds"
    | "studdedAddons"
    | "studdedAddonIds"
    | "extraArmorIds"
    | "customItems"
  > & Partial<Pick<HunterCard, "coins">>,
): number {
  const storage = resolveStorage(card).reduce((sum, i) => sum + i.weightLb, 0);
  const inventory = totalWeight(resolvePack(card));
  const sum = inventory + wornArmorWeight(card) + storage + (card.coins ?? 0) / COINS_PER_LB;
  return Math.round(sum * 10) / 10;
}

export type CarryLabel = "Featherweight" | "Normal" | "Encumbered" | "Heavily Encumbered" | "Over Capacity";

/** One row of the Carried Weight Conditions table, in this hunter's pounds. */
export interface CarryBand {
  label: Exclude<CarryLabel, "Over Capacity">;
  /** Strength × this many pounds is the band's upper limit. */
  multiplier: number;
  /** Upper limit in pounds (inclusive). */
  maxLb: number;
  speedDelta: number;
  /** The rule's effect, short. */
  effect: string;
  note: string;
}

const CARRY_TABLE: Array<Omit<CarryBand, "maxLb">> = [
  { label: "Featherweight", multiplier: 2, speedDelta: 5, effect: "+5 ft speed", note: "Light load — moves quickly (+5 ft)." },
  { label: "Normal", multiplier: 5, speedDelta: 0, effect: "No effect", note: "Carrying comfortably." },
  {
    label: "Encumbered", multiplier: 10, speedDelta: -10,
    effect: "−10 ft speed · Disadvantage on Acrobatics, Stealth and DEX saves",
    note: "Encumbered — speed −10 ft and disadvantage on Dexterity (Acrobatics and Stealth) checks and Dexterity saving throws.",
  },
  {
    label: "Heavily Encumbered", multiplier: 15, speedDelta: -20,
    effect: "−20 ft speed · Disadvantage on STR and DEX checks, attacks and saves",
    note: "Heavily encumbered — speed −20 ft and disadvantage on STR/DEX checks, attacks and saves.",
  },
];

/** The Carried Weight Conditions table (core-rulebook.txt [page 40]) worked
 *  out for a Strength score: Featherweight ≤ STR×2 (+5 ft), Normal ≤ STR×5,
 *  Encumbered ≤ STR×10 (−10 ft), Heavily Encumbered ≤ STR×15 (−20 ft);
 *  anything heavier is Over Capacity. */
export function carryBands(strScore: number): CarryBand[] {
  return CARRY_TABLE.map((band) => ({ ...band, maxLb: strScore * band.multiplier }));
}

/** Carry condition from Strength score + carried weight (see carryBands). */
export function carryCondition(
  strScore: number,
  weightLb: number,
): { label: CarryLabel; speedDelta: number; note: string; maxLb: number | null } {
  const band = carryBands(strScore).find((entry) => weightLb <= entry.maxLb);
  if (band) return { label: band.label, speedDelta: band.speedDelta, note: band.note, maxLb: band.maxLb };
  return {
    label: "Over Capacity",
    speedDelta: 0,
    note: "Over capacity — can't carry this normally.",
    maxLb: null,
  };
}
