import type { DocumentData } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";

function invalid(): never {
  throw new HttpsError("invalid-argument", "Check the shop name, items and prices.");
}

function label(value: unknown, max: number): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) invalid();
  return value.trim();
}

function id(value: unknown): string {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,120}$/.test(value)) invalid();
  return value;
}

export function priceInGold(price: unknown): number {
  if (typeof price !== "number" || !Number.isFinite(price) || price < 0 || price > 100_000) invalid();
  return Math.round(price * 100) / 100;
}

/** Only project the same fields as the app's shop editor. Never merge a
 * client-supplied object into the game's roster, clock or battle. */
export function sessionShop(input: unknown) {
  if (!input || typeof input !== "object") invalid();
  const shop = input as Record<string, unknown>;
  if (typeof shop.open !== "boolean" || !Array.isArray(shop.lines) || shop.lines.length > 40) invalid();
  const ids = new Set<string>();
  const lines = shop.lines.map((entry: unknown) => {
    if (!entry || typeof entry !== "object") invalid();
    const line = entry as Record<string, unknown>;
    const key = id(line.id);
    if (ids.has(key)) invalid();
    ids.add(key);
    return {
      id: key, name: label(line.name, 60), priceGp: priceInGold(line.priceGp),
      ...(line.itemId != null ? { itemId: id(line.itemId) } : {}),
      ...(line.note != null ? { note: label(line.note, 80) } : {}),
    };
  });
  return {
    open: shop.open && lines.length > 0,
    ...(shop.name != null ? { name: label(shop.name, 60) } : {}),
    lines,
  };
}

/** A request is for the item and price the hunter actually saw. A removed
 * line's id can be reused when the DM restocks the table. */
export function sameOffer(line: DocumentData, offer: DocumentData) {
  return line.name === offer.name && (line.itemId ?? null) === (offer.itemId ?? null)
    && priceInGold(line.priceGp) === offer.priceGp && (line.note ?? "") === (offer.note ?? "");
}

/** Different purities occupy separate stacks. A new catalogue vial is
 * Tainted by default. Leave all other inventory entries intact. */
export function receiveItem(existing: unknown, itemId: string): DocumentData[] {
  const inventory: DocumentData[] = Array.isArray(existing) ? [...existing] : [];
  const index = inventory.findIndex(entry => entry?.itemId === itemId
    && (itemId !== "blood-vial" || (entry.purity ?? "tainted") === "tainted"));
  if (index < 0) inventory.push({ itemId, qty: 1 });
  else {
    const stack = inventory[index];
    inventory[index] = { ...stack, qty: Math.max(0, Number(stack.qty) || 0) + 1 };
  }
  return inventory;
}
