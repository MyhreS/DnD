import type { BloodvialPurity } from "@/types";
import { useShopTradeStore } from "../store/shopTradeStore";

/** On an item page while the session shop is open for this Hunter: put the
 * item in the shop's sell list and bring the shop into view. */
export function AskToSellButton({ characterId, itemId, purity }: { characterId: string; itemId: string; purity?: BloodvialPurity }) {
  const shop = useShopTradeStore((state) => state.shop);
  const askToSell = useShopTradeStore((state) => state.askToSell);
  if (shop?.characterId !== characterId) return null;
  return <button type="button" className="sheet-secondary item-detail-sell" data-haptic="light"
    onClick={() => askToSell(purity ? `${itemId}~${purity}` : itemId)}>
    Ask to sell <small>The shop is open — name your price</small>
  </button>;
}
