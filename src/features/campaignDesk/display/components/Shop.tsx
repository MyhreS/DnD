import { ShopPricing } from "../../../game/components/ShopPricing";
import { readGold } from "../../../play/lib/shopPrices";
import { useLayoutEffect, useRef, useState } from "react";
import { isMap, useShelf } from "../../reference/model";
import { useMediaPreview } from "../../media/hooks/useMediaPreview";
import type { CampaignMedia } from "../../types";
import { offer, tileSize, type Offer } from "../lib/offers";

export function ShopPicker({ open, close, active }: {
  open: (items: Offer[]) => void; close: () => void; active: boolean;
}) {
  const { data, loading, error, retry } = useShelf();
  const [ids, setIds] = useState<string[]>([]);
  const [pick, setPick] = useState(false);
  const [query, search] = useState("");
  const [group, filter] = useState("");
  const items = data.items;
  const stock = ids.flatMap(id => items.filter(i => i.id === id));
  const [custom, edit] = useState<Record<string, string>>({});
  const prices: Record<string, number> = {};
  let invalid = false;
  for (const item of stock) {
    const raw = custom[item.id];
    const value = readGold(raw || offer(item).cost);
    if (value !== undefined) prices[item.id] = value;
    else if (raw) invalid = true;
  }
  function remove(id: string) {
    setIds(ids.filter(key => key !== id));
    edit(current => {
      const copy = { ...current };
      delete copy[id];
      return copy;
    });
  }
  const matches = items.filter(i => (!group || group === i.category) &&
    [i.name, i.type, i.aliases].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return <section className="shop-picker">
    <div className="desk-display-heading">
      <h3>Select items for the store · {stock.length}</h3>
      <button type="button" aria-expanded={pick} aria-label={pick ? "Done selecting" : "Add items"} onClick={() => setPick(!pick)}>{pick ? "Done" : "＋"}</button>
    </div>
    {error && <button type="button" onClick={retry}>Retry catalogue</button>}
    {pick && <>
      <input aria-label="Search shop items" placeholder="Find an item…" value={query} onChange={e => search(e.target.value)} />
      <select aria-label="Item category" value={group} onChange={e => filter(e.target.value)}>
        <option value="">All categories</option>
        {[...new Set(items.map(i => i.category))].map(c => <option key={c}>{c}</option>)}
      </select>
    </>}
    {!pick && stock.length > 0 && <>
      <ShopPricing prices={invalid ? {} : prices} change={next =>
        edit(Object.fromEntries(Object.entries(next).map(([id, value]) => [id, String(value)])))} />
      <small>Enter GP or clear a field to restore its list price.</small>
      {invalid && <small role="alert">Enter 0 to 100,000 GP with up to two decimals.</small>}
    </>}
    <div className="shop-list">
      {loading ? "Loading items…" : pick && !matches.length ? "No matching items" :
        (pick ? matches : stock).map(i => {
          const chosen = ids.includes(i.id);
          if (!pick) return <div className="shop-line" key={i.id}>
            <label htmlFor={"shop-price-" + i.id}>{i.name}<small>List · {offer(i).cost}</small></label>
            <input id={"shop-price-" + i.id} aria-label={"Price for " + i.name}
              inputMode="decimal" placeholder={String(readGold(offer(i).cost) ?? "Ask")}
              value={custom[i.id] ?? ""} aria-invalid={!!custom[i.id] && prices[i.id] === undefined}
              onChange={e => edit({ ...custom, [i.id]: e.target.value })} />
            <span>GP</span>
            <button type="button" aria-label={"Remove " + i.name} onClick={() => remove(i.id)}>−</button>
          </div>;
          return <button key={i.id} type="button" aria-pressed={chosen}
            onClick={() => chosen ? remove(i.id) : setIds([...ids, i.id])}>
            <span>{chosen ? "✓" : "+"}</span><span>{i.name}</span><b>{custom[i.id] ? custom[i.id] + " GP" : offer(i).cost}</b>
          </button>;
        })}
    </div>
    <small>Session screen only · Changes wait until you open or update the shop.</small>
    <div className="desk-display-heading">
      {active && <button type="button" onClick={close}>Close shop</button>}
      <button className="btn btn-primary" type="button" disabled={!stock.length || invalid}
        onClick={() => { setPick(false); open(stock.map(i => custom[i.id]
          ? { ...offer(i), cost: prices[i.id] + " GP" } : offer(i))); }}>{active ? "Update shop" : "Open shop"}</button>
    </div>
  </section>;
}

function Picture({ file }: { file: CampaignMedia }) {
  const { scope } = useShelf();
  const { url } = useMediaPreview(scope, file);
  return url ? <img src={url} alt="" /> : null;
}

export function ShopGrid({ offers }: { offers: Offer[] }) {
  const { files } = useShelf();
  const ref = useRef<HTMLDivElement>(null);
  const [size, resize] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current!;
    const layout = () => resize(tileSize(offers.length, el.clientWidth, el.clientHeight));
    layout();
    const observer = new ResizeObserver(layout);
    observer.observe(el);
    return () => observer.disconnect();
  }, [offers.length]);
  return <div ref={ref} className="shop-grid">
    {offers.map((item, i) => {
      const file = files.get(item.art);
      return <div className="shop-cell" key={i} style={{ width: size, height: size }}>
        <section>
          {file?.kind === "image" && !isMap(file) && <Picture key={file.id} file={file} />}
          <header><strong>{item.name}</strong><b>{item.cost}</b></header>
          <footer><span>{item.weight}</span><span>{item.carry}</span></footer>
        </section>
      </div>;
    })}
  </div>;
}
