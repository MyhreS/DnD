import { useEffect, useRef } from "react";
import { useShopStore } from "@/features/play/store/shopStore";
import type { Game, ShopState } from "@/types";
import { shopOffers, type Ware } from "../lib/shopWares";
import type { SessionScreenController } from "../lib/session";

/** The one session shop (`game.shop`): what players see and ask to buy from,
 * and — while the DM shows it — the session screen's shop tiles. Any change to
 * the stored shop (from this window, another DM window, or a purchase) is
 * mirrored on the screen, and closing it clears the screen. */
export function useTableShop(game: Game | undefined, session: SessionScreenController, showing: boolean, wares: Ware[]) {
  const busy = useShopStore(state => state.busy);
  const error = useShopStore(state => state.error);
  const write = useShopStore(state => state.open);
  const shut = useShopStore(state => state.close);
  const offers = shopOffers(game?.shop, wares);
  const shown = useRef("");
  // While this window's own write is on its way, the stored shop is stale.
  const writing = useRef(false);
  const signature = offers.length ? JSON.stringify(offers) : "";
  useEffect(() => {
    if (!showing) { shown.current = ""; return; }
    if (writing.current || signature === shown.current) return;
    shown.current = signature;
    if (signature) session.show("shop", "", "", JSON.parse(signature));
    else session.ready();
  }, [showing, signature, session]);

  return {
    busy, error, isOpen: !!game?.shop?.open,
    /** Open or update the shop, for players and on the session screen. */
    open: async (shop: ShopState) => {
      if (!game) return false;
      const next = { ...shop, open: true };
      const tiles = shopOffers(next, wares);
      // Show first: a new screen window needs this click's activation.
      shown.current = JSON.stringify(tiles);
      session.show("shop", "", "", tiles);
      writing.current = true;
      const ok = await write(game.id, next).finally(() => { writing.current = false; });
      if (!ok && !game.shop?.open) session.ready();
      return ok;
    },
    close: async () => {
      if (game?.shop?.open && !await shut(game.id, game.shop)) return false;
      if (showing) session.ready();
      return true;
    },
  };
}
