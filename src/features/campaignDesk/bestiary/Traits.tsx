import { useContext, useMemo, useState } from "react";
import { Sources } from "../board/Find";
import { BoardButton } from "../board/Board";
import { move, profile } from "./lib/profile";

function category(text: string) {
  if (/madness|fear|mind|sight/i.test(text)) return "Mind & fear";
  if (/resistan|immune|regener|defen|armor|weakness/i.test(text)) return "Defence";
  if (/swim|climb|fly|speed|movement|leap/i.test(text)) return "Movement";
  if (/senses|perception|smell|hearing|darkvision/i.test(text)) return "Senses";
  if (/attack|strike|damage|hit/i.test(text)) return "Offence";
  return "Other";
}

export function Traits() {
  const ctx = useContext(Sources);
  const [term, search] = useState("");
  const [kind, filter] = useState("");
  const rows = useMemo(()=>{
    const list = new Map<string,string[]>();
    for (const enemy of ctx?.enemies ?? []) {
      if (enemy.archived) continue;
      const sheet = profile(ctx?.tactics.get(enemy.id), enemy.note);
      for (const line of sheet.rows.find(([k])=>k==="TRAITS")?.[1] ?? []) {
        const users = list.get(line) ?? [];
        users.push(enemy.name);
        list.set(line,users);
      }
    }
    return [...list].map(([line,users])=>({line,users,kind:category(line),...move(line)}))
      .sort((a,b)=>a.line.localeCompare(b.line));
  },[ctx]);
  return <section className="desk-panel gm-traits">
    <header><h2>Traits</h2>
      <input type="search" className="input" aria-label="Find traits" placeholder="Trait or creature…" value={term} onChange={e=>search(e.target.value)} />
      <select className="input" value={kind} onChange={e=>filter(e.target.value)} aria-label="Trait category">
        <option value="">All categories</option>
        {[...new Set(rows.map(r=>r.kind))].sort().map(k=><option key={k}>{k}</option>)}
      </select>
    </header>
    {rows.filter(r=>(!kind || kind===r.kind) && [r.line,...r.users].join(" ").toLowerCase().includes(term.trim().toLowerCase())).map(r=>
      <article key={r.line}><small>{r.kind}</small>
        <h3>{r.title || "Trait"}</h3><p>{r.body}</p>
        <details><summary>{r.users.length} creatures</summary>{r.users.join(" · ")}</details>
        <BoardButton tile={{ id:"trait:"+r.line,title:r.title || "Trait",text:r.line }} />
      </article>)}
  </section>;
}
