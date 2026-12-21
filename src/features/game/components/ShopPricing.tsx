import { useState } from "react";
import { adjustGold } from "../../play/lib/shopPrices";
import "./shop-pricing.css";

export function ShopPricing({ prices, change }: {
  prices: Record<string, number>;
  change: (next: Record<string, number>) => void;
}) {
  const [raw, setRaw] = useState("");
  const [undo, remember] = useState<{ before: typeof prices; after: typeof prices }>();
  const percent = Number(raw.replace(",", "."));
  const valid = /^[+-]?\d+([.,]\d{1,2})?$/.test(raw) && percent >= -100 && percent <= 10000;
  const entries = Object.entries(prices);
  const next = Object.fromEntries(entries.map(([id, n]) => [id, adjustGold(n, percent)]));
  const overflow = valid && Object.values(next).some(n => n > 100000);
  const canUndo = undo && Object.keys(undo.after).length === entries.length && entries.every(([id, n]) => undo.after[id] === n);
  return <div className="shop-adjust">
    <strong>Adjust all current prices</strong>
    <div>{[-50, -25, 25, 50, 100].map(n =>
      <button key={n} type="button" aria-pressed={percent === n} onClick={() => setRaw(String(n))}>
        {n > 0 ? "+" : ""}{n}%
      </button>)}</div>
    <div>
      <input aria-label="Price change in percent" placeholder="± %" value={raw}
        onChange={e => setRaw(e.target.value.trim())} />
      <button type="button" disabled={!entries.length || !valid || !percent || overflow}
        onClick={() => { remember({ before: prices, after: next }); change(next); setRaw(""); }}>Apply</button>
      {canUndo && <button type="button" onClick={() => { change(undo.before); remember(undefined); }}>Undo</button>}
    </div>
    {raw && !valid && <small>Enter −100 to +10,000 with up to two decimal places.</small>}
    {overflow && <small>Reduce the increase to stay within 100,000 GP per item.</small>}
    {!entries.length && <small>Enter a price first. Unpriced items stay at Ask.</small>}
  </div>;
}
