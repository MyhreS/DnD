import { useState } from "react";
import { resolveShopPurchase } from "@/api/shopRequests";
import type { Game, ShopRequest } from "@/types";
import { matchesShopRequest } from "@/features/play/lib/shop";
import { useShopRequests } from "../hooks/useShopRequests";

function blockedReason(game: Game, request: ShopRequest) {
  if (!game.shop?.open) return "Reopen the shop to approve this purchase.";
  if (!game.shop.lines.some(line => matchesShopRequest(line, request))) return "The offer changed. Decline this request so the hunter can ask again.";
  if (!game.participantRoster.some(row => row.uid === request.uid && row.characterId === request.characterId)) return "This hunter has left the table.";
  return null;
}

/** The DM's queue of purchase requests: approve takes the gold and gives the
 * item; decline just answers. */
export function ShopRequestList({ game, live }: { game: Game; live: boolean }) {
  const gameId = game.id;
  const pending = useShopRequests(gameId, live).filter((request) => request.status === "pending");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  if (pending.length === 0) return null;

  async function answer(requestId: string, approve: boolean) {
    setBusy(requestId);
    setError("");
    try {
      await resolveShopPurchase(gameId, requestId, approve);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not answer the request.");
    } finally {
      setBusy(null);
    }
  }

  return <div className="shop-requests" role="region" aria-label="Purchase requests">
    <p className="shop-requests-title"><span aria-hidden="true">!</span>{pending.length} purchase request{pending.length === 1 ? "" : "s"} waiting</p>
    {error && <p className="banner-error" role="alert">{error}</p>}
    {pending.map((request) => {
      const reason = blockedReason(game, request);
      return <article key={request.id}>
        <span>
          <b>{request.characterName}</b> wants <b>{request.lineName}</b> for {request.priceGp} GP
          {reason && <small>{reason}</small>}
        </span>
        <div>
          <button type="button" className="btn btn-primary" data-haptic="success" disabled={!!reason || busy !== null} onClick={() => void answer(request.id, true)}>Approve</button>
          <button type="button" className="btn btn-ghost" data-haptic disabled={busy !== null} onClick={() => void answer(request.id, false)}>Decline</button>
        </div>
      </article>;
    })}
  </div>;
}
