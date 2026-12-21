import { useState, type ReactNode } from "react";
import { requestShopPurchase } from "@/api/shopRequests";
import { lineItem, matchesShopRequest } from "@/features/play/lib/shop";
import type { Game, ShopLine, ShopRequest } from "@/types";
import "./player-shop.css";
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

  // A long list is grouped by type, once it holds more than one kind.
  const groups = new Map<string, ShopLine[]>();
  for (const line of lines) {
    const kind = lineItem(line)?.category ?? "Curiosities";
    groups.set(kind, [...groups.get(kind) ?? [], line]);
  }
  const grouped = groups.size > 1 && lines.length >= 6;

  return <section className="player-shop" aria-labelledby="player-shop-title">
    <header className="player-shop-head">
      <h3 id="player-shop-title">{shop.name || "The shop"}</h3>
      <span className="player-shop-open">Open</span>
      <span className="player-shop-purse" title="Your gold">{coins} GP</span>
    </header>
    {freshNames.length > 0 && <div className="player-shop-new" role="status">
      <p><b>{game.dmName} added</b> {freshNames.join(", ")}</p>
      <button type="button" onClick={markSeen}>Got it</button>
    </div>}
    {message && <p className="player-shop-message" role="status">{message}</p>}
    {[...groups].map(([kind, wares]) => <div className="player-shop-group" key={kind}>
      {grouped && <h4>{kind}</h4>}
      <ul className="player-shop-list">
        {wares.map((line) => <ShopRow key={line.id} line={line} grouped={grouped} isNew={fresh.has(line.id)} dm={game.dmName}
          latest={requests.find((request) => matchesShopRequest(line, request))} coins={coins}
          blocked={!live || !characterId} asking={asking === line.id} onAsk={() => void ask(line)} />)}
      </ul>
    </div>)}
  </section>;
}

/** One ware: name and facts, its price, and a small "Ask" to buy it. */
function ShopRow({ line, grouped, isNew, dm, latest, coins, blocked, asking, onAsk }: {
  line: ShopLine; grouped: boolean; isNew: boolean; dm: string; latest: ShopRequest | undefined; coins: number;
  blocked: boolean; asking: boolean; onAsk: () => void;
}) {
  const item = lineItem(line);
  const pending = latest?.status === "pending";
  const tooPoor = coins < line.priceGp;
  // Under a type heading the row leaves the type out.
  const meta = [!grouped && item?.category, item?.weightLb ? `${item.weightLb} lb` : null, line.note].filter(Boolean).join(" · ");
  const name = pending ? `Waiting for ${dm}…` : asking ? "Asking…" : tooPoor ? "Not enough gold"
    : latest?.status === "approved" ? "Ask to buy another" : latest ? "Ask again" : "Ask to buy";
  const label = pending ? "Waiting" : asking ? "Asking…" : latest?.status === "approved" ? "Again" : "Ask";
  return <li className={`player-shop-item${isNew ? " is-new" : ""}${tooPoor ? " is-short" : ""}`}>
    <div className="player-shop-what">
      <strong>{line.name}{isNew && <span className="player-shop-badge">New</span>}</strong>
      {meta && <small>{meta}</small>}
      {pending && <span className="player-shop-status">Asked · waiting for {dm}</span>}
      {latest?.status === "approved" && <span className="player-shop-status is-approved">Bought ✓ — in your inventory</span>}
      {latest?.status === "declined" && <span className="player-shop-status is-declined">{dm} said no</span>}
    </div>
    <b className="player-shop-price" title={tooPoor ? "Not enough gold" : undefined}>{line.priceGp} GP</b>
    <button type="button" className="player-shop-ask" data-haptic="light" aria-label={name} title={name}
      disabled={blocked || pending || tooPoor || asking} onClick={onAsk}>{label}</button>
  </li>;
}
