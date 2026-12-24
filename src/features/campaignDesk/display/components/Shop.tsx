import { ShopPricing } from "../../../game/components/ShopPricing";
import { MAX_SHOP_LINES } from "../../../play/lib/shop";
import { useState, useEffect, useContext } from "react";
import { Sources } from "../../board/Find";
import { useShelf } from "../../reference/model";
import { normalizeShopState } from "../../../play/lib/shop";
import type { Game } from "@/types";
import type { useTableShop } from "../hooks/useTableShop";
import { customWare, draftFromShop, linePrice, shopFromDraft, stockWare, type DraftLine, type Ware } from "../lib/shopWares";

/** The session shop's stock, prices and open/closed state. One shop: players
 * see it in their Shop panel and the session screen shows it while it's open. */
export function ShopPicker({ game, wares, loading, failed, retry, shop }: {
  game: Game | undefined; wares: Ware[]; loading: boolean; failed: boolean; retry: () => void;
  shop: ReturnType<typeof useTableShop>;
}) {
  // The stored shop seeds the draft, and replaces it whenever it changes while
  // the DM has nothing unsaved (e.g. it was changed from another window).
  const stored = JSON.stringify(game?.shop ?? null);
  const fresh = () => ({ base: stored, dirty: false, rows: draftFromShop(game?.shop, wares), name: game?.shop?.name ?? "" });
  const [draft, setDraft] = useState(fresh);
  if (draft.base !== stored && !draft.dirty) setDraft(fresh());
  const change = (next: Partial<{ rows: DraftLine[]; name: string }>) => setDraft({ ...draft, ...next, dirty: true });
  const [pick, setPick] = useState(false);
  const [query, search] = useState("");
  const [group, filter] = useState("");
  const rows = draft.rows;
  const next = shopFromDraft(rows, draft.name);
  const prices = Object.fromEntries(rows.flatMap(row => {
    const price = linePrice(row);
    return price === undefined ? [] : [[row.id, price]];
  }));
  const remove = (id: string) => change({ rows: rows.filter(row => row.id !== id) });
  const needle = query.trim().toLowerCase();
  const matches = wares.filter(i => (!group || group === i.category) && i.search.toLowerCase().includes(needle));
  const custom = needle && !wares.some(i => i.name.toLowerCase() === needle) && !group ? customWare(query) : null;
  const stocked = new Set(rows.map(row => row.key));
  const full = rows.length >= MAX_SHOP_LINES;

  const { scope } = useShelf();
  const sources = useContext(Sources);
  const [message, report] = useState("");
  const [saving, wait] = useState(false);
  const presets = Array.from(sources?.saved.values() ?? []).filter(e=>e.notes.startsWith("@shop "));
  function load(notes:string) {
    if (!notes || (draft.dirty && !window.confirm("Replace your unsaved shop draft?"))) return;
    try {
      const value = normalizeShopState(JSON.parse(notes.split("\n")[0].slice(6)));
      if (!value?.lines.length) throw Error();
      change({ name:value.name ?? "", rows:draftFromShop(value,wares) });
      setPick(false);
      report("Loaded privately. Review before opening.");
    } catch { report("Cannot read this shop. Check its journal entry."); }
  }
  useEffect(()=>{
    const reload = (e:Event) => load((e as CustomEvent<string>).detail);
    window.addEventListener("gm-load-shop",reload);
    return ()=>window.removeEventListener("gm-load-shop",reload);
  });
  async function savePreset() {
    if (!next?.name || !next.lines.length || scope.preview) return;
    wait(true);
    try {
      const { addJournalEntries } = await import("@/api/campaignJournal");
      await addJournalEntries(scope,[{id:crypto.randomUUID().replaceAll("-","").slice(0,20),kind:"plan",
        title:"Shop · "+next.name,notes:"@shop "+JSON.stringify(next)+"\n\n"+next.lines.map(l=>"- "+l.name+" · "+l.priceGp+" GP").join("\n"),
        createdAt:0,updatedAt:0,pinned:false,handout:""}]);
      report("Saved to Journal.");
    } catch { report("Unable to save shop. Your draft is still here."); }
    finally { wait(false); }
  }
  async function publish() {
    if (!next) return;
    setPick(false);
    if (await shop.open(next)) setDraft(current => ({ ...current, dirty: false }));
  }

  return <section className="shop-picker">
    <div className="desk-display-heading">
      <h3>Select items for the store · {rows.length}</h3>
      <button type="button" aria-expanded={pick} aria-label={pick ? "Done selecting" : "Add items"} onClick={() => setPick(!pick)}>{pick ? "Done" : "＋"}</button>
    </div>
    {!pick && <>
      <select aria-label="Load saved shop" value="" onChange={e=>load(presets.find(p=>p.id===e.target.value)?.notes ?? "")}>
        <option value="">Load saved shop…</option>
        {presets.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}
      </select>
      <button type="button" disabled={scope.preview || saving || !next?.name || !rows.length} onClick={()=>void savePreset()}>Save as new shop in Journal</button>
      {!game && <small>Start a session to open the shop for players.</small>}
      {message && <small role="status">{message}</small>}
    </>}
    {failed && <button type="button" onClick={retry}>Retry catalogue</button>}
    {pick && <>
      <input aria-label="Search shop items" placeholder="Find an item…" value={query} onChange={e => search(e.target.value)} />
      <select aria-label="Item category" value={group} onChange={e => filter(e.target.value)}>
        <option value="">All categories</option>
        {[...new Set(wares.map(i => i.category))].map(c => <option key={c}>{c}</option>)}
      </select>
    </>}
    {!pick && <input aria-label="Shop name" placeholder="Shop name (optional)" maxLength={60} value={draft.name}
      onChange={e => change({ name: e.target.value })} />}
    {!pick && rows.length > 0 && <>
      <ShopPricing prices={prices} change={values =>
        change({ rows: rows.map(row => row.id in values ? { ...row, price: String(values[row.id]) } : row) })} />
      <small>Enter GP or clear a field to restore its list price.</small>
      {!next && <small role="alert">Give every item a price from 0 to 100,000 GP, with up to two decimals.</small>}
    </>}
    <div className="shop-list">
      {loading && pick ? "Loading items…" : pick ? <>
        {custom && <button type="button" disabled={full} onClick={() => change({ rows: stockWare(rows, custom) })}>
          <span>+</span><span>Add “{custom.name}” as a custom item</span><b>Set price</b>
        </button>}
        {!matches.length && !custom ? "No matching items" : matches.slice(0, 120).map(i => {
          const chosen = stocked.has(i.key);
          return <button key={i.key} type="button" aria-pressed={chosen} disabled={!chosen && full}
            onClick={() => change({ rows: chosen ? rows.filter(row => row.key !== i.key) : stockWare(rows, i) })}>
            <span>{chosen ? "✓" : "+"}</span><span>{i.name}</span><b>{i.listGp !== undefined ? i.listGp + " GP" : "Ask"}</b>
          </button>;
        })}
      </> : rows.map(row => <div className="shop-line" key={row.id}>
        <label htmlFor={"shop-price-" + row.id}>{row.name}<small>List · {row.listGp !== undefined ? row.listGp + " GP" : "none"}</small></label>
        <input id={"shop-price-" + row.id} aria-label={"Price for " + row.name}
          inputMode="decimal" placeholder={row.listGp !== undefined ? String(row.listGp) : "GP"}
          value={row.price} aria-invalid={linePrice(row) === undefined}
          onChange={e => change({ rows: rows.map(r => r.id === row.id ? { ...r, price: e.target.value } : r) })} />
        <span>GP</span>
        <button type="button" aria-label={"Remove " + row.name} onClick={() => remove(row.id)}>−</button>
      </div>)}
    </div>
    <small>{shop.isOpen ? "Open · players can ask to buy" : "Closed"} · Shown on the session screen and in players’ Shop. Changes wait until you open or update the shop.</small>
    {shop.error && <small role="alert">{shop.error}</small>}
    <div className="desk-display-heading">
      {shop.isOpen && <button type="button" disabled={shop.busy} onClick={() => void shop.close()}>Close shop</button>}
      <button className="btn btn-primary" type="button" disabled={!game || !rows.length || !next || shop.busy}
        onClick={() => void publish()}>{shop.isOpen ? "Update shop" : "Open shop"}</button>
    </div>
  </section>;
}
