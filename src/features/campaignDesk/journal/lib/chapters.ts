import type { JournalEntry } from "./entries";

export const parentId=(s:string)=>s.match(/^@parent (\S+)$/m)?.[1] ?? "";
export function chapterOrder(entries:JournalEntry[],tree:boolean) {
  const depth=new Map<string,number>(), results:JournalEntry[]=[];
  if (!tree) return {results:entries,depth};
  entries=[...entries].sort((a,b)=>rank(a)-rank(b)||a.id.localeCompare(b.id));
  const children=new Map<string,JournalEntry[]>(), ids=new Set(entries.map(e=>e.id));
  for(const e of entries){
    const p=parentId(e.notes);
    if(!children.has(p))children.set(p,[]);
    children.get(p)!.push(e);
  }
  function visit(e:JournalEntry,d:number){
    if(depth.has(e.id))return;
    depth.set(e.id,d);results.push(e);
    for(const c of children.get(e.id)??[])visit(c,d+1);
  }
  for(const e of entries)if(!ids.has(parentId(e.notes)))visit(e,0);
  for(const e of entries)visit(e,0);
  return {results,depth};
}

export const tabKinds=["scene","lore","plan"] as const;
export const tabKind=(e:JournalEntry)=>e.kind==="location"||e.kind==="npc"?"scene":e.kind;
export const icons=["💀","🩸","🪦","🐙","🦑","👁","🕷","🦇","🧠","🕯","⚔","🗝","🌙","📜","🧭","⚓"];
export const icon=(e:JournalEntry)=>e.notes.match(/^@icon (\S+)$/m)?.[1]??(tabKind(e)==="lore"?"📜":tabKind(e)==="plan"?"🧭":"💀");
const rank=(e:JournalEntry)=>Number(e.notes.match(/^@rank (\S+)$/m)?.[1]??e.title.match(/^(\d+) · /)?.[1]??(1000+e.createdAt/1000000));
export function meta(notes:string,key:string,value:string){
 const tags=notes.match(/^@(parent|icon|rank|material) .+$/gm)?.filter(x=>!x.startsWith("@"+key+" "))??[];
 if(value)tags.push("@"+key+" "+value);
 const body=notes.replace(/^@(parent|icon|rank|material) .+$/gm,"").trimEnd();
 return body+(tags.length?"\n\n"+tags.join("\n"):"");
}
export function moveTab(entries:JournalEntry[],from:string,target:JournalEntry,where:string){
 const entry=entries.find(e=>e.id===from);
 if(!entry||entry===target)return;
 const parent=where==="inside"?target.id:parentId(target.notes);
 const seen=new Set([from]);
 for(let id=parent;id;){
   if(seen.has(id))return;
   seen.add(id);
   id=parentId(entries.find(e=>e.id===id)?.notes??"");
 }
 const siblings=chapterOrder(entries,true).results.filter(e=>e!==entry&&parentId(e.notes)===parent);
 const at=where==="inside"?siblings.length:siblings.indexOf(target)+Number(where==="after");
 const a=siblings[at-1],b=siblings[at];
 const position=a&&b?(rank(a)+rank(b))/2:a?rank(a)+1:b?rank(b)-1:1;
 return {entry,notes:meta(meta(entry.notes,"parent",parent),"rank",String(position))};
}
