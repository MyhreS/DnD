import type { ReactNode } from "react";

/** One ware to buy or item to sell: name and facts, a price, and "Add" —
 * which becomes a − n + quantity once the line is in the basket. */
export function PlayerShopRow({ name, badge, meta, status, price, qty, max, disabled, short, onQty }: {
  name: string; badge?: ReactNode; meta?: ReactNode; status?: ReactNode; price: string;
  qty: number; max: number; disabled: boolean; short?: boolean; onQty: (qty: number) => void;
}) {
  return <li className={`player-shop-item${badge ? " is-new" : ""}${short ? " is-short" : ""}${qty > 0 ? " is-picked" : ""}`}>
    <div className="player-shop-what">
      <strong>{name}{badge}</strong>
      {meta && <small>{meta}</small>}
      {status}
    </div>
    <b className="player-shop-price">{price}</b>
    {qty > 0 ? <div className="player-shop-qty" role="group" aria-label={`${name} quantity`}>
      <button type="button" data-haptic="light" aria-label={`One less ${name}`} disabled={disabled} onClick={() => onQty(qty - 1)}>−</button>
      <output>{qty}</output>
      <button type="button" data-haptic="light" aria-label={`One more ${name}`} disabled={disabled || qty >= max} onClick={() => onQty(qty + 1)}>+</button>
    </div> : <button type="button" className="player-shop-ask" data-haptic="light" aria-label={`Add ${name}`}
      disabled={disabled} onClick={() => onQty(1)}>Add</button>}
  </li>;
}
