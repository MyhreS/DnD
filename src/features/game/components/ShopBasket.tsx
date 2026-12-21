import { useState } from "react";
import { requestShopBasket, requestShopSale } from "@/api/shopRequests";
import { carryLoad, loadAfter } from "@/features/hunter/lib/carryLoad";
import { lineItem } from "@/features/play/lib/shop";
import { basketLines, lineTotal, parseOffer, sellLines, type Sellable } from "@/features/play/lib/shopTrade";
import { COINS_PER_LB } from "@/lib/inventory";
import type { HunterCard, ShopLine } from "@/types";
import { useShopTradeStore, type TradeKind } from "../store/shopTradeStore";

const round = (value: number) => Math.round(value * 10) / 10;

/** The picked lines, their total against the purse and the load, an optional
 * price of the player's own, and one "Ask" that sends them all to the DM. */
export function ShopBasket({ kind, gameId, hunter, lines, items, blocked }: {
  kind: TradeKind; gameId: string; hunter?: HunterCard; lines: ShopLine[]; items: Sellable[]; blocked: boolean;
}) {
  const basket = useShopTradeStore((state) => state.baskets[kind]);
  const clear = useShopTradeStore((state) => state.clear);
  const [offerText, setOfferText] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const selling = kind === "sell";
  const buys = selling ? [] : basketLines(basket, lines);
  const sells = selling ? sellLines(basket, items) : [];
  const picked = selling
    ? sells.map(line => ({ name: line.name, qty: line.qty, priceGp: line.priceGp, weightLb: items.find(row => row.itemId === line.itemId)?.item.weightLb ?? 0 }))
    : buys.map(({ line, qty }) => ({ name: line.name, qty, priceGp: line.priceGp, weightLb: lineItem(line)?.weightLb ?? 0 }));
  if (picked.length === 0) {
    return <p className="player-shop-hint">{selling ? "Add what you want to sell, then name your price." : "Add wares to your basket to ask for them all at once."}</p>;
  }
  const total = lineTotal(picked);
  const offer = parseOffer(offerText);
  const price = offer ?? total;
  const coins = hunter?.coins ?? 0;
  const short = !selling && coins < price;
  const itemsLb = round(picked.reduce((sum, line) => sum + line.weightLb * line.qty, 0));
  const load = hunter ? carryLoad(hunter) : null;
  const after = load && loadAfter(load, (selling ? -itemsLb : itemsLb) + (selling ? price : -price) / COINS_PER_LB);
  const count = picked.reduce((sum, line) => sum + line.qty, 0);

  async function send() {
    if (!hunter || offer === undefined) return;
    setSending(true);
    setMessage("");
    try {
      const named = offer === total ? null : offer;
      if (selling) await requestShopSale(gameId, hunter.id, sells, named);
      else await requestShopBasket(gameId, hunter.id, buys, named);
      clear(kind);
      setOfferText("");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "The request could not be sent.");
    } finally {
      setSending(false);
    }
  }

  return <section className="player-shop-basket" aria-label={selling ? "Items to sell" : "Your basket"}>
    <header>
      <h4>{selling ? "To sell" : "Basket"} · {count} item{count === 1 ? "" : "s"}</h4>
      <button type="button" className="player-shop-link" onClick={() => clear(kind)} disabled={sending}>Clear</button>
    </header>
    <ul>{picked.map((line, index) => <li key={index}><span>{line.name}{line.qty > 1 && ` ×${line.qty}`}</span><span>{lineTotal([line])} GP</span></li>)}</ul>
    <p className="player-shop-total">
      <span>{selling ? "Value" : "Total"} <b>{total} GP</b></span>
      {!selling && <span className={short ? "is-short" : undefined}>You have {coins} GP</span>}
    </p>
    {itemsLb > 0 && <p className="player-shop-load">
      {selling ? "Lightens you by" : "Weighs"} {itemsLb} lb
      {after?.changes && <span className={after.worse ? "is-worse" : "is-better"}> · Would put you at {after.weight} lb → {after.label}</span>}
    </p>}
    <label className="player-shop-offer">
      <span>{selling ? "Your asking price" : "Offer a price"} <small>optional — haggle with the DM</small></span>
      <span className="player-shop-offer-field">
        <input className="input" inputMode="decimal" placeholder={String(total)} value={offerText} aria-invalid={offer === undefined || undefined}
          aria-label={selling ? "Asking price in GP" : "Offered price in GP"} onChange={event => setOfferText(event.target.value)} />
        <span aria-hidden="true">GP</span>
      </span>
    </label>
    {message && <p className="player-shop-message" role="alert">{message}</p>}
    {short && <p className="player-shop-message">Not enough gold for {price} GP.</p>}
    <button type="button" className="btn btn-primary player-shop-send" data-haptic="success"
      disabled={blocked || sending || short || offer === undefined || !hunter} onClick={() => void send()}>
      {sending ? "Asking…" : `${selling ? "Ask to sell" : "Ask to buy"} · ${price} GP`}
    </button>
  </section>;
}
