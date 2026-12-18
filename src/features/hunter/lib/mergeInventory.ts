import { BLOODVIAL_ITEM_ID, bloodvialPurityOf } from "@/data/bloodvial";
import type { InventoryEntry } from "@/types";

/** One inventory line per item — except Bloodvials, which keep one line per
 * purity (core-rulebook.txt [page 123]); a line without one is Tainted. */
function lineKey(entry: Pick<InventoryEntry, "itemId" | "purity">): string {
  return entry.itemId === BLOODVIAL_ITEM_ID ? `${entry.itemId}#${bloodvialPurityOf(entry)}` : entry.itemId;
}

export function mergeInventory(base: InventoryEntry[], additions: InventoryEntry[]): InventoryEntry[] {
  const lines = new Map<string, InventoryEntry>();
  for (const entry of [...base, ...additions]) {
    const key = lineKey(entry);
    const current = lines.get(key);
    const purity = entry.itemId === BLOODVIAL_ITEM_ID ? bloodvialPurityOf(entry) : undefined;
    lines.set(key, { itemId: entry.itemId, qty: (current?.qty ?? 0) + entry.qty, ...(purity ? { purity } : {}) });
  }
  return [...lines.values()].filter((entry) => entry.qty > 0);
}
