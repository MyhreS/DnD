import type { Sellable } from "@/features/play/lib/shopTrade";
import { useShopTradeStore } from "../store/shopTradeStore";
import { PlayerShopRow } from "./PlayerShopRow";

/** What the Hunter carries, to offer the shop: the pack plus worn armour and
 * storage. Each shows its suggested value (half the list price). */
export function ShopSellList({ items, disabled }: { items: Sellable[]; disabled: boolean }) {
  const basket = useShopTradeStore((state) => state.baskets.sell);
  const setQty = useShopTradeStore((state) => state.setQty);
  if (items.length === 0) return <p className="player-shop-message">Your Hunter carries nothing to sell.</p>;
  return <ul className="player-shop-list">
    {items.map((row) => {
      const qty = Math.min(basket[row.key] ?? 0, row.qty);
      const meta = [row.item.category, row.qty > 1 ? `${row.qty} carried` : null, row.item.weightLb ? `${row.item.weightLb} lb` : null].filter(Boolean).join(" · ");
      return <PlayerShopRow key={row.key} name={row.name} price={row.unitGp ? `${row.unitGp} GP` : "Name a price"} qty={qty} max={row.qty}
        meta={meta} disabled={disabled} onQty={(next) => setQty("sell", row.key, next, row.qty)}
        status={row.worn && <span className="player-shop-status is-worn">{qty >= row.qty ? "Worn · selling it takes it off" : "Worn"}</span>} />;
    })}
  </ul>;
}
