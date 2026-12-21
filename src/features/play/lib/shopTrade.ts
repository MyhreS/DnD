// Pure rules for the player's shop basket, sell list and negotiated prices.
// The server (functions/src/shopTrade.ts) applies the same arithmetic.
import { BLOODVIAL_ITEM_ID, bloodvialPurityOf } from "@/data/bloodvial";
import { itemFor } from "@/lib/customItems";
import { resolveInventory } from "@/lib/inventory";
import type { BloodvialPurity, HunterCard, Item, ShopLine, ShopRequest, ShopRequestLine } from "@/types";

export const MAX_REQUEST_LINES = 12;
export const MAX_LINE_QTY = 20;

/** Picked lines → quantity (shop line ids when buying, sell keys when selling). */
export type Basket = Record<string, number>;

const cents = (gold: number) => Math.round(gold * 100) / 100;

export function setQty(basket: Basket, key: string, qty: number, max = MAX_LINE_QTY): Basket {
  const next = { ...basket };
  const amount = Math.min(Math.max(0, Math.floor(qty)), max);
  if (amount > 0 && (key in basket || Object.keys(basket).length < MAX_REQUEST_LINES)) next[key] = amount;
  else delete next[key];
  return next;
}

/** The basket against the shop as it stands: lines that left the shop drop out. */
export function basketLines(basket: Basket, lines: ShopLine[]): { line: ShopLine; qty: number }[] {
  return lines.filter(line => basket[line.id] > 0).map(line => ({ line, qty: basket[line.id] }));
}

export function lineTotal(lines: { priceGp: number; qty: number }[]): number {
  return cents(lines.reduce((sum, line) => sum + line.priceGp * line.qty, 0));
}

/** The price for the lines the DM accepts. With no offer it is their list
 * total; an offer for the whole request is shared out by list value. */
export function agreedPrice(request: Pick<ShopRequest, "lines" | "offerGp">, soldIds: string[] | null): number {
  const sold = soldIds ? request.lines.filter(line => soldIds.includes(line.lineId)) : request.lines;
  const list = lineTotal(request.lines);
  const part = lineTotal(sold);
  if (request.offerGp == null) return part;
  if (sold.length === request.lines.length) return cents(request.offerGp);
  return list > 0 ? cents(request.offerGp * part / list) : 0;
}

/** A typed offer: blank means "the list price"; junk is refused. */
export function parseOffer(text: string): number | null | undefined {
  const raw = text.trim().replace(/\s*gp$/i, "").replace(",", ".");
  if (!raw) return null;
  if (!/^\d+(?:\.\d{0,2})?$/.test(raw)) return undefined;
  const value = Number(raw);
  return value <= 100_000 ? value : undefined;
}

/** No selling rule in the rulebook; the table's default is half the app's
 * list price. Unpriced and found items start at 0 for the player to name. */
export function sellValue(item: Pick<Item, "priceGp">): number {
  return typeof item.priceGp === "number" ? cents(item.priceGp / 2) : 0;
}

export interface Sellable {
  key: string;
  itemId: string;
  purity?: BloodvialPurity;
  name: string;
  item: Item;
  /** How many the Hunter owns. */
  qty: number;
  unitGp: number;
  /** Worn armour or storage: selling the last copy takes it off. */
  worn: boolean;
}

/** Everything the Hunter can offer for sale: the pack, plus worn armour and
 * storage. A worn piece kept in the pack as proof of purchase counts once. */
export function sellables(card: Pick<HunterCard, "inventory" | "customItems" | "mainArmorId" | "addonArmorIds" | "extraArmorIds" | "equippedStorageIds">): Sellable[] {
  const armor = new Set([card.mainArmorId, ...card.addonArmorIds ?? [], ...card.extraArmorIds ?? []].filter((id): id is string => !!id));
  const storage = new Set(card.equippedStorageIds ?? []);
  const rows = new Map<string, Sellable>();
  const add = (item: Item, qty: number, purity?: BloodvialPurity) => {
    const key = purity ? `${item.id}~${purity}` : item.id;
    const current = rows.get(key);
    rows.set(key, { key, itemId: item.id, ...(purity ? { purity } : {}), name: purity ? `${item.name} (${purity})` : item.name, item,
      qty: (current?.qty ?? 0) + qty, unitGp: sellValue(item), worn: current?.worn ?? false });
  };
  for (const entry of resolveInventory(card)) add(entry.item, entry.qty, entry.item.id === BLOODVIAL_ITEM_ID ? entry.purity : undefined);
  for (const id of armor) {
    const item = itemFor(card, id);
    if (!item) continue;
    if (!rows.has(id)) add(item, 1);
    rows.set(id, { ...rows.get(id)!, worn: true });
  }
  for (const id of storage) {
    const item = itemFor(card, id);
    if (!item) continue;
    add(item, 1);
    rows.set(id, { ...rows.get(id)!, worn: true });
  }
  return [...rows.values()].sort((a, b) => a.item.category.localeCompare(b.item.category) || a.name.localeCompare(b.name));
}

/** The lines a sell request sends, from the picked sellables. */
export function sellLines(basket: Basket, items: Sellable[]) {
  return items.filter(row => basket[row.key] > 0).map(row => ({
    itemId: row.itemId, ...(row.purity ? { purity: row.purity } : {}), name: row.name, priceGp: row.unitGp, qty: Math.min(basket[row.key], row.qty),
  }));
}

export const isOpen = (request: ShopRequest) => request.status === "pending" || request.status === "countered";

/** The Hunter's open request in one direction, else their latest answered one. */
export function currentRequest(requests: ShopRequest[], kind: ShopRequest["kind"]): ShopRequest | undefined {
  const mine = requests.filter(request => request.kind === kind);
  return mine.find(isOpen) ?? mine[0];
}

export function describeLines(lines: ShopRequestLine[]): string {
  return lines.map(line => line.qty > 1 ? `${line.lineName} ×${line.qty}` : line.lineName).join(", ");
}

/** Firestore → ShopRequest. Requests from before baskets hold one line. */
export function normalizeShopRequest(id: string, data: Record<string, unknown>, ms: (value: unknown) => number): ShopRequest {
  const num = (value: unknown) => Number(value) || 0;
  const lines: ShopRequestLine[] = Array.isArray(data.lines)
    ? (data.lines as Record<string, unknown>[]).map(line => ({
      lineId: String(line.lineId ?? ""), lineName: String(line.lineName ?? "Item"),
      itemId: typeof line.itemId === "string" ? line.itemId : null,
      ...(typeof line.note === "string" ? { note: line.note } : {}),
      ...(typeof line.purity === "string" ? { purity: bloodvialPurityOf({ purity: line.purity as BloodvialPurity }) } : {}),
      priceGp: num(line.priceGp), qty: Math.max(1, num(line.qty)),
    }))
    : [{ lineId: String(data.lineId ?? ""), lineName: String(data.lineName ?? "Item"), itemId: typeof data.itemId === "string" ? data.itemId : null,
      ...(typeof data.note === "string" ? { note: data.note } : {}), priceGp: num(data.priceGp), qty: 1 }];
  const status = ["pending", "countered", "approved", "declined", "withdrawn"].includes(String(data.status)) ? data.status as ShopRequest["status"] : "pending";
  const gold = (value: unknown) => typeof value === "number" ? value : null;
  return {
    id, uid: String(data.uid ?? ""), characterId: String(data.characterId ?? ""), characterName: String(data.characterName ?? "Hunter"),
    kind: data.kind === "sell" ? "sell" : "buy", lines, listGp: typeof data.listGp === "number" ? data.listGp : lineTotal(lines),
    offerGp: gold(data.offerGp), counterGp: gold(data.counterGp), paidGp: gold(data.paidGp),
    soldLineIds: Array.isArray(data.soldLineIds) ? data.soldLineIds.map(String) : null,
    status, createdAt: ms(data.createdAt), resolvedAt: data.resolvedAt ? ms(data.resolvedAt) : null,
  };
}
