import { useState } from "react";
import { resolveShopRequest } from "@/api/shopRequests";
import { isOpen } from "@/features/play/lib/shopTrade";
import type { Game, ShopRequest } from "@/types";
import { ShopRequestCard, type DmAnswer } from "./ShopRequestCard";

/** The DM's queue of shop requests — baskets to buy and items to sell. */
export function ShopRequestList({ game, requests }: { game: Game; requests: ShopRequest[] }) {
  const gameId = game.id;
  const open = requests.filter(isOpen);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  if (open.length === 0) return null;
  const waiting = open.filter(request => request.status === "pending").length;

  async function answer(requestId: string, reply: DmAnswer) {
    setBusy(requestId);
    setError("");
    try {
      await resolveShopRequest(gameId, requestId, reply);
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not answer the request.");
      return false;
    } finally {
      setBusy(null);
    }
  }

  return <div className="shop-requests" role="region" aria-label="Purchase requests">
    <p className="shop-requests-title"><span aria-hidden="true">!</span>
      {waiting > 0 ? `${waiting} shop request${waiting === 1 ? "" : "s"} waiting` : "Waiting on hunters"}
    </p>
    {error && <p className="game-alert" role="alert">{error}</p>}
    {open.map((request) => <ShopRequestCard key={request.id} game={game} request={request} busy={busy !== null}
      onAnswer={reply => answer(request.id, reply)} />)}
  </div>;
}
