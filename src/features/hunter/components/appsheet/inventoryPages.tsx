import type { HunterCard } from "@/types";
import { InventoryItemDetail } from "./InventoryItemDetail";
import { inventoryLines, type InventoryLine } from "./inventoryLines";

export function inventoryDetails(line: InventoryLine) {
  return {
    id: "item-" + line.id,
    title: line.item.name,
    eyebrow: "Inventory",
    content: <InventoryItemDetail id={line.id} />,
  };
}

/** The pack chapter shows unassigned units only. Resolve the complete line
 * again here so the detail view includes every copy and its actual location. */
export function itemPage(card: HunterCard, id: string) {
  const line = inventoryLines(card).lines.find(row => row.id === id);
  return line ? inventoryDetails(line) : undefined;
}
