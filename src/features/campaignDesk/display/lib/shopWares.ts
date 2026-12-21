import { ITEMS } from "@/data/items";
import { MAX_SHOP_LINES, nextLineId } from "@/features/play/lib/shop";
import { readGold } from "@/features/play/lib/shopPrices";
import type { ShopLine, ShopState } from "@/types";
import type { Item as ReferenceItem } from "../../reference/model";
import { offer, type Offer } from "./offers";

/** Something the DM can stock: an app catalogue item (bought into the
 * Hunter's inventory), enriched by the campaign's reference catalogue (its
 * art and list price), or a reference-only ware that becomes a custom item. */
export interface Ware {
  key: string;
  name: string;
  category: string;
  search: string;
  /** The list price, when there is one. */
  listGp?: number;
  itemId?: string;
  weight: string;
  carry: string;
  art?: string;
}

/** One row of the DM's shop draft. `price` is the DM's text; blank keeps the list price. */
export interface DraftLine {
  id: string;
  key: string;
  name: string;
  itemId?: string;
  note?: string;
  listGp?: number;
  price: string;
}

const norm = (name: string) => name.trim().toLocaleLowerCase();

export function shopWares(reference: ReferenceItem[]): Ware[] {
  const wares = new Map<string, Ware>();
  for (const item of ITEMS) wares.set(norm(item.name), {
    key: item.id, name: item.name, category: item.category, search: `${item.name} ${item.category}`,
    ...(typeof item.priceGp === "number" ? { listGp: item.priceGp } : {}),
    itemId: item.id, weight: item.weightLb ? `${item.weightLb} lb` : "", carry: item.carry,
  });
  for (const item of reference) {
    const known = wares.get(norm(item.name));
    const listGp = readGold(offer(item).cost) ?? known?.listGp;
    wares.set(norm(item.name), {
      key: known?.key ?? "ref:" + item.id, name: item.name, category: item.category || known?.category || "Gear",
      search: [item.name, item.type, item.aliases, item.category].join(" "),
      ...(listGp !== undefined ? { listGp } : {}), ...(known?.itemId ? { itemId: known.itemId } : {}),
      weight: item.weight || known?.weight || "", carry: item.carry || known?.carry || "",
      ...(item.images[0] ? { art: item.images[0] } : {}),
    });
  }
  return [...wares.values()];
}

function find(wares: Ware[], line: Pick<ShopLine, "itemId" | "name">) {
  return wares.find(ware => line.itemId ? ware.itemId === line.itemId : norm(ware.name) === norm(line.name))
    ?? wares.find(ware => norm(ware.name) === norm(line.name));
}

/** The stored shop as an editable draft, prices shown only where the DM changed them. */
export function draftFromShop(shop: ShopState | undefined, wares: Ware[]): DraftLine[] {
  return (shop?.lines ?? []).map(line => {
    const ware = find(wares, line);
    return {
      id: line.id, key: ware?.key ?? "line:" + line.id, name: line.name,
      ...(line.itemId ? { itemId: line.itemId } : {}), ...(line.note ? { note: line.note } : {}),
      ...(ware?.listGp !== undefined ? { listGp: ware.listGp } : {}),
      price: ware?.listGp === line.priceGp ? "" : String(line.priceGp),
    };
  });
}

export function stockWare(draft: DraftLine[], ware: Ware): DraftLine[] {
  if (draft.length >= MAX_SHOP_LINES || draft.some(line => line.key === ware.key)) return draft;
  const id = nextLineId(draft.map(line => ({ id: line.id, name: line.name, priceGp: 0 })));
  return [...draft, {
    id, key: ware.key, name: ware.name.trim().slice(0, 60),
    ...(ware.itemId ? { itemId: ware.itemId } : {}), ...(ware.listGp !== undefined ? { listGp: ware.listGp } : {}), price: "",
  }];
}

/** A typed name the catalogue doesn't hold, sold as a custom item. */
export function customWare(name: string): Ware {
  const clean = name.trim().slice(0, 60);
  return { key: "custom:" + norm(clean), name: clean, category: "Custom", search: clean, weight: "", carry: "" };
}

export function linePrice(line: DraftLine): number | undefined {
  return line.price.trim() ? readGold(line.price) : line.listGp;
}

/** The draft as the stored shop, or null while a ware still has no valid price. */
export function shopFromDraft(draft: DraftLine[], name: string): ShopState | null {
  const lines: ShopLine[] = [];
  for (const line of draft) {
    const priceGp = linePrice(line);
    if (priceGp === undefined) return null;
    lines.push({ id: line.id, ...(line.itemId ? { itemId: line.itemId } : {}), name: line.name, priceGp, ...(line.note ? { note: line.note } : {}) });
  }
  const title = name.trim().slice(0, 60);
  return { open: lines.length > 0, ...(title ? { name: title } : {}), lines };
}

/** The open shop as tiles for the public session screen. */
export function shopOffers(shop: ShopState | undefined, wares: Ware[]): Offer[] {
  if (!shop?.open) return [];
  return shop.lines.map(line => {
    const ware = find(wares, line);
    return { name: line.name, cost: line.priceGp + " GP", weight: ware?.weight ?? "", carry: ware?.carry ?? "", art: ware?.art ?? "" };
  });
}
