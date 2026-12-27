import { browse } from "./browse";
import { useMemo, useRef, useState } from "react";
import { RealmSelect } from "@/components/RealmSelect";
import { BoardButton } from "../board/Board";
import { JournalReader } from "../journal/components/JournalReader";
import { useShelf } from "./model";
import { riteIndex } from "./riteIndex";
import "./reference.css";

type Row = ReturnType<typeof riteIndex>[number];
const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
const rank = (r: Row) => r.level ? "Level " + r.level : r.group;
function Page({ row }: { row: Row }) {
  const heading = [...new Set([row.group, rank(row), row.type])].filter(Boolean).join(" · ");
  const extra = [row.users.length ? "**Performed by**  " + row.users.join(" · ") : "",
    row.books.length ? "**Also found in**  " + row.books.join(" · ") : "", row.source];
  const text = [heading, ...row.facts.map(([k,v]) => "**" + k + "**  " + v), ...row.rules, ...extra].filter(Boolean).join("\n\n");
  return <div className="entry-text">
    <p className="ref-kicker">{heading}</p>
    <h2>{row.name}</h2>
    <BoardButton tile={{ id: "rite:" + row.id, title: row.name, text, journal: true }} />
    {!!row.facts.length && <dl>{row.facts.map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
    <JournalReader notes={[...row.rules, ...extra].filter(Boolean).join("\n\n")} />
  </div>;
}

export function Rites() {
  const { data, loading, error, retry } = useShelf();
  const rows = useMemo(() => riteIndex(data), [data]);
  const [query, search] = useState("");
  const [group, select] = useState("");
  const [level, setLevel] = useState("");
  const [id, choose] = useState("");
  const panel = useRef<HTMLElement>(null);
  const term = fold(query);
  const groups = [...new Set(rows.map(r => r.group))].sort();
  const subset = rows.filter(r => !group || group === r.group);
  const levels = [...new Set(subset.flatMap(r => r.level ? [r.level] : []))].sort((a,b) => a-b);
  const matches = subset.filter(r => (!level || String(r.level) === level) &&
    (!term || fold([r.name, r.group, rank(r), r.type, r.aliases, r.source, ...r.users, ...r.books, ...r.rules, ...r.facts.flat()].join(" ")).includes(term)))
    .sort((a,b) => Number(!fold(a.name).includes(term)) - Number(!fold(b.name).includes(term)));
  const row = matches.find(r => r.id === id) ?? matches[0];
  return <section ref={panel} className="desk-panel ref-library" data-reading={!!id && !!row}>
    <aside>
      <div className="ref-heading"><h1>Rites</h1><span>{matches.length} / {rows.length}</span></div>
      <input className="input" type="search" aria-label="Search rites" placeholder="Name, performer, effect…" value={query}
        onChange={e => { search(e.target.value); choose(""); }} />
      <RealmSelect className="input" aria-label="Rite source" value={group}
        onChange={e => { select(e.target.value); setLevel(""); choose(""); }}>
        <option value="">All sources</option>
        {groups.map(g => <option key={g} value={g}>{g} ({rows.filter(r => r.group === g).length})</option>)}
      </RealmSelect>
      {!!levels.length && <RealmSelect className="input" aria-label="Rite level" value={level}
        onChange={e => { setLevel(e.target.value); choose(""); }}>
        <option value="">All levels</option>
        {levels.map(l => <option key={l} value={l}>Level {l}</option>)}
      </RealmSelect>}
      {loading && <small>Loading campaign rites…</small>}
      {error && <button type="button" onClick={retry}>Retry campaign rites</button>}
      <div className="desktop-list" key={[group,level,query].join("/")}>
        {matches.map(r => <button type="button" key={r.id} onKeyDown={browse} aria-current={row === r || undefined} onClick={e => {
            e.currentTarget.focus(); choose(r.id);
            if (window.matchMedia("(max-width: 979px)").matches) panel.current?.scrollIntoView({block:"start"});
          }}>
          {r.name}<small>{[rank(r), r.users.length && r.group.startsWith("NPC") ? r.users.join(", ") : r.type].join(" · ")}</small>
        </button>)}
        {!row && <p>No matching entries.</p>}
      </div>
    </aside>
    {row && <article key={row.id}>
      <button type="button" className="game-text-button ref-back" onClick={() => choose("")}>‹ Back to rites</button>
      <Page row={row} />
    </article>}
  </section>;
}
