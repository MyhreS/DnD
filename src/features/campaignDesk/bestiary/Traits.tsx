import { useContext, useMemo, useState } from "react";
import { Sources } from "../board/Find";
import { BoardButton } from "../board/Board";
import { move, profile } from "./lib/profile";

function category(text: string) {
  if (/^Unique · /.test(text)) return "Unique";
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
  const families=new Map<string,typeof rows>();
  for(const row of rows){
    if(kind && kind!==row.kind)continue;
    if(![row.line,...row.users].join(" ").toLowerCase().includes(term.trim().toLowerCase()))continue;
    const name=row.title.replace(/\s+\+\d+$/,"").trim()||row.line;
    const key=name.toLowerCase();
    if(!families.has(key))families.set(key,[]);
    families.get(key)!.push(row);
  }
  return <section className="desk-panel gm-traits">
    <header><h2>Traits</h2>
      <input type="search" className="input" aria-label="Find traits" placeholder="Trait or creature…" value={term} onChange={e=>search(e.target.value)} />
      <select className="input" value={kind} onChange={e=>filter(e.target.value)} aria-label="Trait category">
        <option value="">All categories</option>
        {[...new Set(rows.map(r=>r.kind))].sort().map(k=><option key={k}>{k}</option>)}
      </select>
    </header>
    {Array.from(families,([key,variants])=><article key={key}>
      <small>{variants[0].kind} {variants.length>1 && " · "+variants.length+" versions"}</small>
      <h3>{variants[0].title.replace(/\s+\+\d+$/,"") || "Trait"}</h3>
      {variants.map(r=><div key={r.line} style={{paddingBlock:8,borderTop:"1px solid #98825c55"}}>
        <p>{variants.length>1?r.line:r.body}</p>
        <details><summary>{r.users.length} creatures</summary>{r.users.join(" · ")}</details>
        <BoardButton tile={{ id:"trait:"+r.line,title:r.title || "Trait",text:r.line }} />
      </div>)}
      </article>)}
  </section>;
}
