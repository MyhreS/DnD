import { create } from "zustand";
import { setQty, type Basket } from "@/features/play/lib/shopTrade";

export type TradeKind = "buy" | "sell";

/** The player's side of the session shop: what is in the buy basket and the
 * sell list, which tab shows, and — while a shop is open for this player's
 * Hunter — where "Ask to sell" on an inventory item should land. */
interface ShopTradeState {
  /** The open shop this player can trade with, if any. */
  shop: { gameId: string; characterId: string } | null;
  mode: TradeKind;
  baskets: Record<TradeKind, Basket>;
  /** Answered requests the player has acknowledged. */
  dismissed: string[];
  /** Bumped when another page asks the session panel to show the shop. */
  focus: number;
  setShop: (shop: ShopTradeState["shop"]) => void;
  setMode: (mode: TradeKind) => void;
  setQty: (kind: TradeKind, key: string, qty: number, max?: number) => void;
  clear: (kind: TradeKind) => void;
  dismiss: (requestId: string) => void;
  /** From an item page: put one in the sell list and show the shop. */
  askToSell: (key: string) => void;
}

export const useShopTradeStore = create<ShopTradeState>((set) => ({
  shop: null,
  mode: "buy",
  baskets: { buy: {}, sell: {} },
  dismissed: [],
  focus: 0,
  setShop: (shop) => set((state) => state.shop?.gameId === shop?.gameId && state.shop?.characterId === shop?.characterId ? state
    : { shop, baskets: { buy: {}, sell: {} } }),
  setMode: (mode) => set({ mode }),
  setQty: (kind, key, qty, max) => set((state) => ({ baskets: { ...state.baskets, [kind]: setQty(state.baskets[kind], key, qty, max) } })),
  clear: (kind) => set((state) => ({ baskets: { ...state.baskets, [kind]: {} } })),
  dismiss: (requestId) => set((state) => ({ dismissed: [...state.dismissed, requestId] })),
  askToSell: (key) => set((state) => ({
    mode: "sell", focus: state.focus + 1,
    baskets: { ...state.baskets, sell: state.baskets.sell[key] ? state.baskets.sell : setQty(state.baskets.sell, key, 1) },
  })),
}));
