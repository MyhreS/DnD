import { useState } from "react";
import { answerShopRequest } from "@/api/shopRequests";
import { describeLines } from "@/features/play/lib/shopTrade";
import type { ShopRequest } from "@/types";
import { useShopTradeStore } from "../store/shopTradeStore";

/** The player's open request (or the answer to their last one): what was
 * asked, at what price, Accept when the DM counters, and Cancel request at any
 * stage before it is settled. */
export function PlayerShopRequest({ gameId, request, dm, coins, live }: {
  gameId: string; request: ShopRequest; dm: string; coins: number; live: boolean;
}) {
  const dismiss = useShopTradeStore((state) => state.dismiss);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const selling = request.kind === "sell";
  const asked = request.offerGp ?? request.listGp;
  const sold = request.soldLineIds ? request.lines.filter(line => request.soldLineIds!.includes(line.lineId)) : request.lines;
  const short = !selling && request.status === "countered" && coins < (request.counterGp ?? 0);

  async function answer(action: "accept" | "withdraw") {
    setBusy(true);
    setMessage("");
    try {
      await answerShopRequest(gameId, request.id, action);
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "That did not go through.");
    } finally {
      setBusy(false);
    }
  }

  const text = {
    pending: <>Asked {dm} · waiting{request.offerGp != null && <> · you {selling ? "ask" : "offer"} <b>{request.offerGp} GP</b> (list {request.listGp} GP)</>}</>,
    countered: <><b>{dm} counters: {request.counterGp} GP</b> · you {selling ? "asked" : "offered"} {asked} GP</>,
    approved: <>{selling ? "Sold" : "Bought"} ✓ {selling ? "for" : "—"} <b>{request.paidGp} GP</b>{selling ? " added to your purse" : " · in your inventory"}</>,
    declined: <>{dm} said no.</>,
    withdrawn: <>You cancelled this request. Nothing changed hands.</>,
  }[request.status];

  return <section className={`player-shop-request is-${request.status}`} role="status" aria-label={selling ? "Your sale" : "Your purchase"}>
    <p className="player-shop-request-what">
      <span className="player-shop-request-kind">{selling ? "Sell" : "Buy"}</span>
      {describeLines(request.status === "approved" ? sold : request.lines)}
    </p>
    {request.status === "approved" && sold.length < request.lines.length && <small>{dm} took only part of it: {describeLines(sold)}.</small>}
    <p className="player-shop-request-state">{text}</p>
    {message && <p className="player-shop-message" role="alert">{message}</p>}
    {short && <p className="player-shop-message">You have {coins} GP — not enough for the counter.</p>}
    <div className="player-shop-request-actions">
      {request.status === "countered" && <button type="button" className="btn btn-primary" data-haptic="success" disabled={!live || busy || short}
        onClick={() => void answer("accept")}>Accept {request.counterGp} GP</button>}
      {(request.status === "pending" || request.status === "countered") && <button type="button" className="btn btn-ghost" disabled={!live || busy}
        onClick={() => void answer("withdraw")}>Cancel request</button>}
      {(request.status === "approved" || request.status === "declined" || request.status === "withdrawn") &&
        <button type="button" className="btn btn-ghost" onClick={() => dismiss(request.id)}>Got it</button>}
    </div>
  </section>;
}
