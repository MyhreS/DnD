import { useEffect } from "react";
import { useShopTradeStore } from "../store/shopTradeStore";

/** While this player's shop is open, item pages can offer "Ask to sell". */
export function useShopTradeTarget(gameId: string, characterId: string | null | undefined, open: boolean) {
  const setShop = useShopTradeStore((state) => state.setShop);
  useEffect(() => {
    if (!open || !characterId) return;
    setShop({ gameId, characterId });
    return () => setShop(null);
  }, [gameId, characterId, open, setShop]);
}
