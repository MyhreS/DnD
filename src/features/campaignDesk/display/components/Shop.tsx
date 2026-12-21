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
    <div className="shop-list">
      {loading ? "Loading items…" : pick && !matches.length ? "No matching items" :
        (pick ? matches : stock).map(i => {
          const chosen = ids.includes(i.id);
          return <button key={i.id} type="button" aria-pressed={chosen}
            onClick={() => setIds(chosen ? ids.filter(id => id !== i.id) : [...ids, i.id])}>
            <span>{chosen ? pick ? "✓" : "−" : "+"}</span><span>{i.name}</span><b>{offer(i).cost}</b>
          </button>;
        })}
    </div>
    <small>Session screen only · Changes wait until you open the shop.</small>
    <div className="desk-display-heading">
      {active && <button type="button" onClick={close}>Close shop</button>}
      <button className="btn btn-primary" type="button" disabled={!stock.length}
        onClick={() => { setPick(false); open(stock.map(offer)); }}>Open shop</button>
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
