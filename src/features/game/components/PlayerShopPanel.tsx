import { useState, type ReactNode } from "react";
import { requestShopPurchase } from "@/api/shopRequests";
import { lineItem, matchesShopRequest } from "@/features/play/lib/shop";
import type { Game, ShopLine } from "@/types";
import { useRequestStatusHaptics } from "../hooks/useRequestStatusHaptics";
import { useSeenShopLines } from "../hooks/useSeenShopLines";
import { useShopRequests } from "../hooks/useShopRequests";

/** The DM's open shop as a player sees it: what is for sale, what is new, and
 * "Ask to buy" — the DM approves before gold and item change hands. */
export function PlayerShopPanel({ game, characterId, coins, live, closed = null }: {
  game: Game; characterId: string | null | undefined; coins: number; live: boolean;
  /** Shown instead while the shop is closed or empty. */
  closed?: ReactNode;
}) {
  const shop = game.shop;
  const lines = shop?.open ? shop.lines : [];
  const { fresh, markSeen } = useSeenShopLines(game.id, lines.map((line) => line.id));
  const requests = useShopRequests(game.id, live).filter((request) => request.characterId === characterId);
  useRequestStatusHaptics(requests);
  const [asking, setAsking] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  if (!shop?.open || lines.length === 0) return closed;
  const freshNames = lines.filter((line) => fresh.has(line.id)).map((line) => line.name);

  async function ask(line: ShopLine) {
    if (!characterId) return;
    setAsking(line.id);
    setMessage("");
    try {
      await requestShopPurchase(game.id, line, characterId);
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "The request could not be sent.");
    } finally {
      setAsking(null);
    }
  }

  return <section className="game-focus-panel player-shop" aria-labelledby="player-shop-title">
    <header>
      <div><p className="eyebrow">Shop open</p><h3 id="player-shop-title">{shop.name || "The shop"}</h3></div>
      <span className="player-shop-purse">{coins} GP</span>
    </header>
    {freshNames.length > 0 && <div className="player-shop-new" role="status">
      <span aria-hidden="true">✦</span>
      <p><b>{game.dmName} just added</b> {freshNames.join(", ")}</p>
      <button type="button" onClick={markSeen}>Got it</button>
    </div>}
    {message && <p className="player-shop-message" role="status">{message}</p>}
    <div className="player-shop-grid">
      {lines.map((line) => {
        const item = lineItem(line);
        const latest = requests.find((request) => matchesShopRequest(line, request));
        const pending = latest?.status === "pending";
        const tooPoor = coins < line.priceGp;
        return <article key={line.id} className={`player-shop-item${fresh.has(line.id) ? " is-new" : ""}`}>
          {fresh.has(line.id) && <span className="player-shop-badge">New</span>}
          <div><strong>{line.name}</strong><small>{item ? `${item.category} · ${item.carry} · ${item.weightLb} lb` : "Curiosity"}</small>{line.note && <em>{line.note}</em>}</div>
          <b className="player-shop-price">{line.priceGp} GP</b>
          {latest?.status === "approved" && <span className="player-shop-status is-approved">Bought ✓ — in your inventory</span>}
          {latest?.status === "declined" && <span className="player-shop-status is-declined">{game.dmName} said no</span>}
          <button type="button" className="btn btn-primary" data-haptic="light" disabled={!live || !characterId || pending || tooPoor || asking === line.id} onClick={() => void ask(line)}>
            {pending ? `Waiting for ${game.dmName}…` : asking === line.id ? "Asking…" : tooPoor ? "Not enough gold" : latest?.status === "approved" ? "Ask to buy another" : latest ? "Ask again" : "Ask to buy"}
          </button>
        </article>;
      })}
    </div>
  </section>;
}
