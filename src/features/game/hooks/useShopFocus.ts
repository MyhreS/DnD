import { useEffect, useRef } from "react";
import { useShopTradeStore } from "../store/shopTradeStore";
import type { SessionPanelState } from "./useSessionPanel";

/** "Ask to sell" on an item page brings the session panel's Shop into view. */
export function useShopFocus(panel: SessionPanelState, compact: boolean) {
  const focus = useShopTradeStore((state) => state.focus);
  const seen = useRef(focus);
  useEffect(() => {
    if (focus === seen.current) return;
    seen.current = focus;
    if (!compact) panel.open("shop");
    else if (panel.sheet !== "shop") panel.toggleSheet("shop");
  }, [focus, compact, panel]);
}
