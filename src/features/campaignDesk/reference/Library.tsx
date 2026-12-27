import { browse } from "./browse";
import { GiveCard } from "./GiveCard";
import { BoardButton } from "../board/Board";
import { useState } from "react";
import { Artwork } from "./Artwork";
import { ItemsMark } from "./ItemsMark";
import { type Item, type Album, useShelf } from "./model";
import "./reference.css";
import { RealmSelect } from "@/components/RealmSelect";

function ItemPage({ item }: { item: Item }) {
  return <div className="entry-text">
    <p className="ref-kicker">{[item.category, item.type === item.category ? "" : item.type].filter(Boolean).join(" · ")}</p>
    <h2>{item.name}</h2>
    <BoardButton tile={{id:"item:"+item.id,title:item.name,pictures:item.images,text:[
      item.category,item.aliases,[item.price,item.weight,item.carry].filter(Boolean).join(" · "),
      ...item.facts.map(pair=>pair.join("  ")),...item.rules,...item.notes,item.source].filter(Boolean).join("\n\n")}}/>
    {item.aliases && <p className="ref-alias">{item.aliases}</p>}
    <div className="item-price"><strong>{item.price}</strong><span>{item.weight}</span><span>{item.carry}</span></div>
    {!!item.facts.length && <dl>{item.facts.map(([term, detail], i) =>
      <div key={i}><dt>{term}</dt><dd>{detail}</dd></div>)}</dl>}
    {item.rules.map((line, i) => <p key={i}>{line}</p>)}
    {item.notes.length > 0 && <details><summary>GM notes &amp; references</summary>
      {item.notes.map((line, i) => <p key={i}>{line}</p>)}</details>}
    <GiveCard key={item.id} item={item}/><small>{item.source}</small>
  </div>;
}
function Article({ record }: { record: Album | Item }) {
  return <>
    <Artwork ids={record.images} />
    {"category" in record ? <ItemPage item={record} /> :
      <div className="entry-text"><p className="ref-kicker">{record.scope}</p>
        <h2>{record.name}</h2>
        {!record.images.length && <p>No linked artwork yet.</p>}
        {record.text && <p>{record.text}</p>}
      </div>}
  </>;
}
function fold(text: string) { return text.toLocaleLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, ""); }
function group(row: Item | Album) { return "category" in row ? row.category : row.kind; }
function part(row: Item | Album) { return "category" in row ? row.type : row.scope; }
function unique(values: string[]) { return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b)); }

export function Library({ album }: { album?: string }) {
  const { data, error, retry, loading, files } = useShelf();
  const [origin, setOrigin] = useState("");
  const [category, setCategory] = useState("");
  const [type, setType] = useState("");
  const [query, setQuery] = useState("");
  const [id, setId] = useState("");
  const [reading, setReading] = useState(false);
  const rows: (Album | Item)[] = album ? data.albums : data.items.filter(i=>!origin || i.origin===origin);
  const categories = unique(rows.map(group));
  const subset = rows.filter(r => !(album || category) || group(r) === (album || category));
  const sub = unique(subset.map(part));
  const term = fold(query);
  const matches = subset.filter(r => (!type || type === part(r)) && (!term ||
    fold([r.name, group(r), part(r), ...r.images.map(k => files.get(k)?.title),
      "category" in r ? [r.aliases, r.source, ...r.rules].join(" ") : ""].join(" ")).includes(term)))
    .sort((a, b) => Number(!fold(a.name).includes(term)) - Number(!fold(b.name).includes(term)) ||
      a.name.localeCompare(b.name));
  const row = matches.find(r => r.id === id) ?? matches[0];
  function reset() { setId(""); setReading(false); }
  if (loading || error || (!album && !rows.length)) return <section className="desk-panel ref-empty" aria-label={album || "Gear"}>
    <ItemsMark />
    <h1>{album || "Gear"}</h1>
    {loading ? <p role="status">Opening library…</p> : error ? <>
      <p role="alert">Couldn’t open this campaign’s library.</p>
      <button type="button" className="btn btn-primary" onClick={retry}>Try again</button>
    </> : <p>No items in this campaign yet. Items imported from your campaign notes appear here, ready to read or add to your GM screen.</p>}
  </section>;
  return <section className={"desk-panel ref-library" + (album ? " albums" : "")} data-reading={reading && !!row}>
    <aside>
      <div className="ref-heading"><h1>{album || "Gear"}</h1><span>{matches.length} / {subset.length}</span></div>
      <input className="input" type="search" value={query} placeholder={album ? "Find a collection…" : "Name, original name, rule…"}
        aria-label={album ? "Search collections" : "Search items"} onChange={e => { setQuery(e.target.value); reset(); }} />
      {!album && <RealmSelect className="input" aria-label="Gear source" value={origin}
        onChange={e=>{setOrigin(e.target.value);setCategory("");setType("");reset();}}>
        <option value="">All sources</option><option value="Core">Core gear</option><option value="Campaign">Campaign gear</option>
      </RealmSelect>}
      {!album && <RealmSelect className="input" aria-label="Item category" value={category}
        onChange={e => { setCategory(e.target.value); setType(""); reset(); }}>
        <option value="">All gear</option>
        {categories.map(c => <option key={c} value={c}>{c} ({rows.filter(r => group(r) === c).length})</option>)}
      </RealmSelect>}
      {(album || category) && sub.length > 1 && <RealmSelect className="input" aria-label="Subcategory" value={type}
        onChange={e => { setType(e.target.value); reset(); }}>
        <option value="">All subcategories</option>
        {sub.map(c => <option key={c}>{c}</option>)}
      </RealmSelect>}
      <div className="desktop-list" key={category+type+query}>
        {matches.map(r => <button key={r.id} type="button" onKeyDown={browse} aria-current={row === r || undefined}
          onClick={e => { e.currentTarget.focus(); setId(r.id); setReading(true); }}>
          <span>{r.name}</span><small>{part(r)}{r.images.length ? " · " + r.images.length + (r.images.length === 1 ? " image" : " images") : ""}</small>
        </button>)}
        {!row && <p>No matching entries.</p>}
      </div>
    </aside>
    {row && <article key={row.id}>
      <button type="button" className="game-text-button ref-back" onClick={() => setReading(false)}>‹ Back to {album || "items"}</button>
      <Article record={row} />
    </article>}
  </section>;
}
