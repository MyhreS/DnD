import type { Item } from "../../reference/model";

export function offer(item: Item) {
  const cost = item.price.match(/^Buy\s+([\d,.]+\s*GP)\b/i)?.[1] ??
    item.price.match(/^Currency:\s*([\d,.]+\s*GP)/i)?.[1] ?? "Ask";
  return { name: item.name, weight: item.weight, carry: item.carry, cost, art: item.images[0] };
}
export type Offer = ReturnType<typeof offer>;

export function tileSize(count: number, width: number, height: number) {
  let best = 0;
  for (let cols = 1; cols <= count; cols++) {
    best = Math.max(best, Math.min(width / cols, height / Math.ceil(count / cols)));
  }
  return Math.floor(best);
}
