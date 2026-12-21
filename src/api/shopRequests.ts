import { collection, onSnapshot, type Timestamp } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "@/lib/firebase";
import { normalizeShopRequest } from "@/features/play/lib/shopTrade";
import type { BloodvialPurity, ShopLine, ShopRequest } from "@/types";

type BuyLine = { lineId: string; qty: number; offer: ShopLine };
type SellLine = { itemId: string; purity?: BloodvialPurity; name: string; priceGp: number; qty: number };

const requestFn = httpsCallable<{ gameId: string; characterId: string; kind: "buy" | "sell"; lines: BuyLine[] | SellLine[]; offerGp: number | null }, { requestId: string }>(functions, "requestShopPurchase");
const resolveFn = httpsCallable<{ gameId: string; requestId: string; action: "approve" | "decline" | "counter"; lineIds?: string[]; counterGp?: number }, { ok: boolean }>(functions, "resolveShopPurchase");
const answerFn = httpsCallable<{ gameId: string; requestId: string; action: "accept" | "withdraw" }, { ok: boolean }>(functions, "answerShopRequest");

function ms(value: unknown): number {
  if (typeof value === "number") return value;
  if (value && typeof (value as Timestamp).toMillis === "function") return (value as Timestamp).toMillis();
  return 0;
}

export function subscribeShopRequests(gameId: string, onValue: (requests: ShopRequest[]) => void): () => void {
  return onSnapshot(collection(db, "games", gameId, "shopRequests"), (snapshot) => {
    onValue(snapshot.docs.map((doc) => normalizeShopRequest(doc.id, doc.data(), ms)).sort((a, b) => b.createdAt - a.createdAt));
  }, () => onValue([]));
}

/** A player asks to buy a basket of shop lines, optionally naming a price. */
export async function requestShopBasket(gameId: string, characterId: string, basket: { line: ShopLine; qty: number }[], offerGp: number | null): Promise<void> {
  await requestFn({ gameId, characterId, kind: "buy", offerGp, lines: basket.map(({ line, qty }) => ({ lineId: line.id, qty, offer: line })) });
}

/** A player asks to sell items they carry, at their asking price. */
export async function requestShopSale(gameId: string, characterId: string, lines: SellLine[], offerGp: number | null): Promise<void> {
  await requestFn({ gameId, characterId, kind: "sell", lines, offerGp });
}

/** The DM approves (all or the picked lines), declines, or counters a request. */
export async function resolveShopRequest(gameId: string, requestId: string, answer:
  { action: "approve"; lineIds?: string[] } | { action: "decline" } | { action: "counter"; counterGp: number }): Promise<void> {
  await resolveFn({ gameId, requestId, ...answer });
}

/** The player accepts the DM's counter, or withdraws their request. */
export async function answerShopRequest(gameId: string, requestId: string, action: "accept" | "withdraw"): Promise<void> {
  await answerFn({ gameId, requestId, action });
}
