import type { ReactNode } from "react";
import { currentRequest, isOpen, sellables } from "@/features/play/lib/shopTrade";
import type { Game, HunterCard } from "@/types";
import "./player-shop.css";
import { useRequestStatusHaptics } from "../hooks/useRequestStatusHaptics";
import { useSeenShopLines } from "../hooks/useSeenShopLines";
import { useShopRequests } from "../hooks/useShopRequests";
import { useShopTradeTarget } from "../hooks/useShopTradeTarget";
import { useShopTradeStore, type TradeKind } from "../store/shopTradeStore";
import { PlayerShopRequest } from "./PlayerShopRequest";
import { ShopBasket } from "./ShopBasket";
import { ShopBuyList } from "./ShopBuyList";
import { ShopSellList } from "./ShopSellList";

/** The DM's open shop as a player sees it. Buy: pick several wares into a
 * basket. Sell: pick what the Hunter carries. Either way one request goes to
 * the DM, optionally at the player's own price; the DM approves, declines or
 * counters, and nothing changes hands until both agree. */
export function PlayerShopPanel({ game, hunter, live, closed = null }: {
  game: Game; hunter: HunterCard | undefined; live: boolean;
  /** Shown instead while the shop is closed or empty. */
  closed?: ReactNode;
}) {
  const shop = game.shop;
  const lines = shop?.open ? shop.lines : [];
  const characterId = hunter?.id;
  const coins = hunter?.coins ?? 0;
  const { fresh, markSeen } = useSeenShopLines(game.id, lines.map((line) => line.id));
  const requests = useShopRequests(game.id, live).filter((request) => request.characterId === characterId);
  useRequestStatusHaptics(requests);
  useShopTradeTarget(game.id, characterId, lines.length > 0);
  const mode = useShopTradeStore((state) => state.mode);
  const setMode = useShopTradeStore((state) => state.setMode);
  const dismissed = useShopTradeStore((state) => state.dismissed);
  const basket = useShopTradeStore((state) => state.baskets[mode]);
  if (!shop?.open || lines.length === 0) return closed;
  const freshNames = lines.filter((line) => fresh.has(line.id)).map((line) => line.name);
  const items = hunter ? sellables(hunter) : [];
  const latest = currentRequest(requests, mode);
  const open = latest && isOpen(latest) ? latest : undefined;
  const answered = latest && !open && !dismissed.includes(latest.id) && Object.keys(basket).length === 0 ? latest : undefined;
  const blocked = !live || !characterId;
  const waiting = (kind: TradeKind) => requests.some(request => request.kind === kind && isOpen(request));

  return <section className="player-shop" aria-labelledby="player-shop-title">
    <header className="player-shop-head">
      <h3 id="player-shop-title">{shop.name || "The shop"}</h3>
      <span className="player-shop-open">Open</span>
      <span className="player-shop-purse" title="Your gold">{coins} GP</span>
    </header>
    <div className="player-shop-tabs" role="tablist" aria-label="Buy or sell">
      {(["buy", "sell"] as const).map(kind => <button key={kind} type="button" role="tab" aria-selected={mode === kind} data-haptic="selection"
        onClick={() => setMode(kind)}>{kind === "buy" ? "Buy" : "Sell"}{waiting(kind) && <span className="player-shop-dot" aria-label="request waiting" />}</button>)}
    </div>
    {mode === "buy" && freshNames.length > 0 && <div className="player-shop-new" role="status">
      <p><b>{game.dmName} added</b> {freshNames.join(", ")}</p>
      <button type="button" onClick={markSeen}>Got it</button>
    </div>}
    {(open ?? answered) && <PlayerShopRequest gameId={game.id} request={(open ?? answered)!} dm={game.dmName} coins={coins} live={live} />}
    {mode === "buy"
      ? <ShopBuyList lines={lines} hunter={hunter} fresh={fresh} coins={coins} disabled={blocked || !!open} />
      : <ShopSellList items={items} disabled={blocked || !!open} />}
    {!open && <ShopBasket kind={mode} gameId={game.id} hunter={hunter} lines={lines} items={items} blocked={blocked} />}
  </section>;
}
