import { createContext, useContext, useState } from "react";
import type { Tile } from "./Board";
import { useShelf } from "../reference/model";
import { riteIndex } from "../reference/riteIndex";
import { profile } from "../bestiary/lib/profile";
import type { EnemyTemplate } from "@/types";
import type { JournalEntry } from "../journal/lib/entries";

export const Sources = createContext<{
  party?: {hunter:import("@/types").HunterCard;member:import("@/api/campaignAccess").CampaignMember}[];
  loadShop: (value:string)=>void; enemies: EnemyTemplate[]; tactics: ReadonlyMap<string,string>; saved: ReadonlyMap<string,JournalEntry>;
} | null>(null);

export function useMaterials(enabled:boolean) {
  const { data, files } = useShelf();
  const sources = useContext(Sources);

  const hits: { type: string; tile: Tile }[] = [];
  if (sources && enabled) {
    const add = (type: string, tile: Tile) => hits.push({ type, tile });
    for (const e of sources.enemies) {
      if (e.archived) continue;
      const sheet = profile(sources.tactics.get(e.id), e.note);
      add("Bestiary", { id:"enemy:"+e.id,title:e.name,sheet:{ ...sheet,hp:sheet.hp || String(e.maxHp ?? "—"),ac:sheet.ac || String(e.ac ?? "—"),initiative:String(e.initiative) },pictures:data.links[e.id]?.images });
      for (const line of sheet.rows.find(([k])=>k==="TRAITS")?.[1] ?? []) {
        const id="trait:"+line;
        if (!hits.some(h=>h.tile.id===id)) add("Traits",{id,title:line.split(". ")[0],text:line});
      }
      const text = sheet.references.find(([k])=>k==="TACTICS")?.[1].join("\n");
      if (text) add("Tactics",{id:"tactics:enemy:"+e.id,title:e.name+" · Tactics",text});
    }
    for (const item of data.items) add("Gear",{id:"item:"+item.id,title:item.name,pictures:item.images,
      text:[item.category,item.aliases,item.price,item.carry,item.weight,...item.facts.map(f=>f.join(" · ")),...item.rules,...item.notes].filter(Boolean).join("\n")});
    for (const r of riteIndex(data)) add("Rites",{id:"rite:"+r.id,title:r.name,journal:true,
      text:[r.group,r.level,r.type,...r.facts.map(f=>f.join(" · ")),...r.rules,...r.users,r.source].filter(Boolean).join("\n\n")});
    for (const entry of sources.saved.values()) add("Journal",{id:"journal:"+entry.id,title:entry.title,journal:true,text:[entry.notes,entry.handout].join("\n\n")});
    for (const a of data.albums) add(a.kind,{id:"album:"+a.id,title:a.name,pictures:a.images,text:a.text});
    for (const f of files.values()) if (f.kind==="image") add(f.folder || "Image",{id:"image:"+f.id,title:f.title,pictures:[f.id]});
  }
  return hits;
}

export function Find({ open, attach=false }: { open: (tile: Tile) => void; attach?:boolean }) {
  const [query, search] = useState("");
  const term = query.trim().toLowerCase();
  const hits=useMaterials(!!term);
  const results = hits.filter(({tile,type}) => [tile.title,type,tile.text].join(" ").toLowerCase().includes(term))
    .sort((a,b)=>Number(b.tile.title.toLowerCase().includes(term))-Number(a.tile.title.toLowerCase().includes(term)));
  return <div className="board-find">
    <input type="search" value={query} placeholder="Find & add…" aria-label={attach?"Attach material":"Search GM library"}
      onKeyDown={e=>{e.stopPropagation(); if(e.key==="Escape")search("");}} onChange={e=>search(e.target.value)} />
    {term && <div>{!results.length && "No matches"}{results.slice(0,60).map(({type,tile}) =>
      <button type="button" key={tile.id} onClick={()=>{open(tile);search("");}}>＋ {tile.title} · {type}</button>)}</div>}
  </div>;
}
