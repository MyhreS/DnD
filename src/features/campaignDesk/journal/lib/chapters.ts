import type { JournalEntry } from "./entries";

export const parentId=(s:string)=>s.match(/^@parent (\S+)$/m)?.[1] ?? "";
export function chapterOrder(entries:JournalEntry[],tree:boolean) {
  const depth=new Map<string,number>(), results:JournalEntry[]=[];
  if (!tree) return {results:entries,depth};
  entries=[...entries].sort((a,b)=>rank(a)-rank(b)||compareTie(a,b)||a.id.localeCompare(b.id));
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
const positionOf=(e:JournalEntry)=>e.notes.match(/^@rank (\S+)$/m)?.[1]?.split("~");
export const rank=(e:JournalEntry)=>Number(positionOf(e)?.[0]??e.title.match(/^(\d+) · /)?.[1]??(1000+e.createdAt/1000000));
// Batch imports can share a timestamp. Keep their original relative order
// and place a drag between two equal ranks without rewriting either neighbour.
const tie=(e:JournalEntry)=>positionOf(e)?.[1]??Array.from(e.id.toLowerCase()).map(c=>c.charCodeAt(0).toString(16).padStart(4,"0")).join("")+"8";
function compareTie(a:JournalEntry,b:JournalEntry){
 const x=tie(a),y=tie(b);
 return x<y?-1:x>y?1:0;
}
function between(x:string,y:string){
 let prefix="";
 for(let i=0;i<=Math.max(x.length,y.length);i++){
   const lo=parseInt(x[i]??"0",16),hi=parseInt(y[i]??"f",16);
   if(hi-lo>1)return prefix+Math.floor((lo+hi)/2).toString(16);
   prefix+=lo.toString(16);
   if(lo<hi)return x.length>i?x+"8":prefix+"8";
 }
 return x+"8";
}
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
 const value=a&&b&&rank(a)===rank(b)?position+"~"+between(tie(a),tie(b)):String(position);
 return {entry,notes:meta(meta(entry.notes,"parent",parent),"rank",value)};
}
