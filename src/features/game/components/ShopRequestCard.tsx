import { useState } from "react";
import { matchesShopRequest } from "@/features/play/lib/shop";
import { agreedPrice, parseOffer } from "@/features/play/lib/shopTrade";
import type { Game, ShopRequest } from "@/types";

export type DmAnswer = { action: "approve"; lineIds?: string[] } | { action: "decline" } | { action: "counter"; counterGp: number };

function blockedReason(game: Game, request: ShopRequest, picked: string[]) {
  if (!game.shop?.open) return "Reopen the shop to settle this request.";
  if (request.kind === "buy") {
    const changed = request.lines.find(line => picked.includes(line.lineId)
      && !game.shop!.lines.some(ware => matchesShopRequest(ware, line)));
    if (changed) return `${changed.lineName} changed in the shop. Decline so the hunter can ask again.`;
  }
  if (!game.participantRoster.some(row => row.uid === request.uid && row.characterId === request.characterId)) return "This hunter has left the table.";
  return null;
}

/** One buy or sell request as the DM sees it: every line with its list price,
 * the hunter's offer, and Approve (all or ticked lines) / Counter / Decline. */
export function ShopRequestCard({ game, request, busy, onAnswer }: {
  game: Game; request: ShopRequest; busy: boolean; onAnswer: (answer: DmAnswer) => Promise<boolean>;
}) {
  const [picked, setPicked] = useState(() => request.lines.map(line => line.lineId));
  const [countering, setCountering] = useState(false);
  const [counter, setCounter] = useState("");
  const selling = request.kind === "sell";
  const all = picked.length === request.lines.length;
  const price = agreedPrice(request, all ? null : picked);
  const reason = blockedReason(game, request, picked);
  const countered = request.status === "countered";
  const counterGp = parseOffer(counter);

  async function sendCounter() {
    if (counterGp == null) return;
    if (await onAnswer({ action: "counter", counterGp })) { setCountering(false); setCounter(""); }
  }

  return <article className={`shop-request${selling ? " is-sell" : ""}`} aria-label={`${request.characterName} ${selling ? "sells" : "buys"}`}>
    <header>
      <span className="shop-request-kind">{selling ? "Sell" : "Buy"}</span>
      <b>{request.characterName}</b> {selling ? "wants to sell" : "wants to buy"}
    </header>
    <ul className="shop-request-lines">
      {request.lines.map(line => <li key={line.lineId}>
        {request.lines.length > 1 && !countered
          ? <label><input type="checkbox" checked={picked.includes(line.lineId)} disabled={busy}
            onChange={event => setPicked(event.target.checked ? [...picked, line.lineId] : picked.filter(id => id !== line.lineId))} />
            <span>{line.lineName}{line.qty > 1 && ` ×${line.qty}`}</span></label>
          : <span>{line.lineName}{line.qty > 1 && ` ×${line.qty}`}</span>}
        <span className="shop-request-gp">{Math.round(line.priceGp * line.qty * 100) / 100} GP</span>
      </li>)}
    </ul>
    <p className="shop-request-price">
      <span>{selling ? "Value" : "List"} <b>{request.listGp} GP</b></span>
      {request.offerGp != null && <span className="is-offer">{selling ? "Asks" : "Offers"} <b>{request.offerGp} GP</b></span>}
      {countered && <span className="is-counter">You countered <b>{request.counterGp} GP</b> · waiting for {request.characterName}</span>}
    </p>
    {reason && <small>{reason}</small>}
    {countering ? <div className="shop-request-counter">
      <input className="input" inputMode="decimal" aria-label="Counter price in GP" placeholder="GP" value={counter} autoFocus
        onChange={event => setCounter(event.target.value)} onKeyDown={event => { if (event.key === "Enter") void sendCounter(); }} />
      <button type="button" className="btn btn-primary" disabled={busy || counterGp == null} onClick={() => void sendCounter()}>Send counter</button>
      <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setCountering(false)}>Cancel</button>
    </div> : <div>
      {!countered && <button type="button" className="btn btn-primary" data-haptic="success" disabled={!!reason || busy || picked.length === 0}
        onClick={() => void onAnswer({ action: "approve", ...(all ? {} : { lineIds: picked }) })}>
        {all ? (request.offerGp != null ? "Accept" : "Approve") : `Approve ${picked.length} of ${request.lines.length}`} · {price} GP
      </button>}
      <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => { setCounter(String(request.counterGp ?? request.offerGp ?? request.listGp)); setCountering(true); }}>
        {countered ? "Change counter" : "Counter"}
      </button>
      <button type="button" className="btn btn-ghost" data-haptic disabled={busy} onClick={() => void onAnswer({ action: "decline" })}>{countered ? "End negotiation" : "Decline"}</button>
    </div>}
  </article>;
}
