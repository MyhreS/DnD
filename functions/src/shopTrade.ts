// Pure rules behind shop baskets, sell requests and negotiated prices. No
// Firebase imports, so scripts/shop-test.ts can exercise them directly.

type Data = Record<string, unknown>;

export const MAX_REQUEST_LINES = 12;
export const MAX_LINE_QTY = 20;
const VIAL = "blood-vial";

/** A request line, for either direction. `priceGp` is per unit: the shop's
 * asking price when buying, the item's suggested value when selling. */
export interface TradeLine {
  lineId: string;
  lineName: string;
  itemId: string | null;
  note?: string;
  purity?: string;
  priceGp: number;
  qty: number;
}

export class TradeError extends Error {}

export const cents = (gold: number) => Math.round(gold * 100) / 100;

export function lineTotal(lines: Pick<TradeLine, "priceGp" | "qty">[]): number {
  return cents(lines.reduce((sum, line) => sum + line.priceGp * line.qty, 0));
}

/** The price for the lines the DM accepts. With no offer it is their list
 * total; an offer for the whole basket is shared out by list value. */
export function agreedPrice(lines: TradeLine[], soldIds: string[] | null, offerGp: number | null): number {
  const sold = soldIds ? lines.filter(line => soldIds.includes(line.lineId)) : lines;
  const list = lineTotal(lines);
  const part = lineTotal(sold);
  if (offerGp == null) return part;
  if (sold.length === lines.length) return cents(offerGp);
  return list > 0 ? cents(offerGp * part / list) : 0;
}

/** Old single-line requests (before baskets) read as one-line buy requests. */
export function requestLines(request: Data): TradeLine[] {
  if (Array.isArray(request.lines)) return request.lines as TradeLine[];
  return [{
    lineId: String(request.lineId ?? ""), lineName: String(request.lineName ?? "Item"),
    itemId: typeof request.itemId === "string" ? request.itemId : null,
    ...(typeof request.note === "string" ? { note: request.note } : {}),
    priceGp: Number(request.priceGp) || 0, qty: 1,
  }];
}

export function listPrice(request: Data): number {
  return typeof request.listGp === "number" ? request.listGp : lineTotal(requestLines(request));
}

export function offerOf(request: Data): number | null {
  return typeof request.offerGp === "number" ? request.offerGp : null;
}

export function quantity(value: unknown): number {
  if (!Number.isInteger(value) || (value as number) < 1 || (value as number) > MAX_LINE_QTY) {
    throw new TradeError(`Quantities run from 1 to ${MAX_LINE_QTY}.`);
  }
  return value as number;
}

/** The same lines, same quantities — a double tap, not a new basket. */
export function sameLines(a: TradeLine[], b: TradeLine[]): boolean {
  const key = (lines: TradeLine[]) => JSON.stringify(lines.map(line => [line.lineId, line.lineName, line.itemId, line.purity ?? "", line.priceGp, line.qty]).sort());
  return key(a) === key(b);
}

const purityOf = (entry: Data | undefined) => typeof entry?.purity === "string" ? entry.purity : "tainted";
const sameStack = (entry: Data, itemId: string, purity?: string) =>
  entry?.itemId === itemId && (itemId !== VIAL || purityOf(entry) === (purity ?? "tainted"));

/** Different purities occupy separate stacks. A new catalogue vial is
 * Tainted by default. Leave all other inventory entries intact. */
export function receiveItem(existing: unknown, itemId: string, qty = 1): Data[] {
  const inventory: Data[] = Array.isArray(existing) ? [...existing] : [];
  const index = inventory.findIndex(entry => sameStack(entry, itemId));
  if (index < 0) inventory.push({ itemId, qty });
  else {
    const stack = inventory[index];
    inventory[index] = { ...stack, qty: Math.max(0, Number(stack.qty) || 0) + qty };
  }
  return inventory;
}

function worn(card: Data) {
  const list = (value: unknown) => Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  return {
    armor: new Set([...(typeof card.mainArmorId === "string" ? [card.mainArmorId] : []), ...list(card.addonArmorIds), ...list(card.extraArmorIds)]),
    storage: new Set(list(card.equippedStorageIds)),
  };
}

/** How many of an item the Hunter owns. A worn armour piece may also sit in
 * the pack as proof of purchase; that copy is the one being worn. */
export function ownedCount(card: Data, itemId: string, purity?: string): number {
  const stack = (Array.isArray(card.inventory) ? card.inventory as Data[] : []).find(entry => sameStack(entry, itemId, purity));
  const packed = Math.max(0, Number(stack?.qty) || 0);
  const { armor, storage } = worn(card);
  if (armor.has(itemId)) return Math.max(packed, 1);
  return packed + (storage.has(itemId) ? 1 : 0);
}

/** Keep the first `qty` placed copies, as the app's own resize does. */
function resize(slots: unknown[], qty: number): unknown[] {
  const next = slots.slice(0, qty);
  let empty = 0;
  for (const slot of slots.slice(qty)) {
    if (!slot) continue;
    while (empty < next.length && next[empty]) empty++;
    if (empty === next.length) break;
    next[empty++] = slot;
  }
  while (next.length && !next.at(-1)) next.pop();
  return next;
}

/** Take sold items off a Hunter: from the pack first, then off the body
 * (unequipping worn armour or storage). Throws when an item is missing. */
export function removeSold(card: Data, lines: TradeLine[]): Data {
  let inventory = (Array.isArray(card.inventory) ? card.inventory as Data[] : []).map(entry => ({ ...entry }));
  const slots: Record<string, unknown[]> = { ...(card.slotAssignments as Record<string, unknown[]> | undefined ?? {}) };
  const patch: Data = {};
  let mainArmorId = typeof card.mainArmorId === "string" ? card.mainArmorId : null;
  let addons = Array.isArray(card.addonArmorIds) ? card.addonArmorIds as string[] : [];
  let extras = Array.isArray(card.extraArmorIds) ? card.extraArmorIds as string[] : [];
  let studs = Array.isArray(card.studdedAddonIds) ? card.studdedAddonIds as string[] : [];
  let storage = Array.isArray(card.equippedStorageIds) ? card.equippedStorageIds as string[] : [];
  for (const line of lines) {
    const itemId = line.itemId;
    if (!itemId) throw new TradeError(`${line.lineName} is not an item the Hunter carries.`);
    const now = { ...card, inventory, mainArmorId, addonArmorIds: addons, extraArmorIds: extras, equippedStorageIds: storage };
    const owned = ownedCount(now, itemId, line.purity);
    if (owned < line.qty) throw new TradeError(`The Hunter no longer has ${line.qty} × ${line.lineName}.`);
    const left = owned - line.qty;
    const wornArmor = worn(now).armor.has(itemId);
    const wornStorage = storage.includes(itemId);
    const stack = inventory.find(entry => sameStack(entry, itemId, line.purity));
    const packed = Math.max(0, Number(stack?.qty) || 0);
    let packedLeft = wornArmor ? (packed > 0 ? left : 0) : Math.max(0, packed - line.qty);
    if (wornArmor && left < 1) {
      if (mainArmorId === itemId) mainArmorId = null;
      addons = addons.filter(id => id !== itemId);
      extras = extras.filter(id => id !== itemId);
      studs = studs.filter(id => id !== itemId);
      packedLeft = 0;
    }
    if (wornStorage && left - packedLeft < 1) {
      storage = storage.filter(id => id !== itemId);
      for (const [id, places] of Object.entries(slots)) {
        slots[id] = places.map(place => typeof place === "string" && place.startsWith(`storage:${itemId}:`) ? null : place);
      }
    }
    inventory = inventory.map(entry => entry === stack ? { ...entry, qty: packedLeft } : entry)
      .filter(entry => (Number(entry.qty) || 0) > 0);
    const total = inventory.filter(entry => entry.itemId === itemId).reduce((sum, entry) => sum + (Number(entry.qty) || 0), 0);
    if (slots[itemId]) slots[itemId] = resize(slots[itemId], total);
  }
  for (const [id, places] of Object.entries(slots)) {
    while (places.length && !places.at(-1)) places.pop();
    if (!places.length) delete slots[id];
  }
  Object.assign(patch, { inventory, slotAssignments: slots, mainArmorId, addonArmorIds: addons, extraArmorIds: extras, studdedAddonIds: studs, equippedStorageIds: storage });
  return patch;
}
