import type { JournalEntry } from "./entries";

export const parentId=(s:string)=>s.match(/^@parent (\S+)$/m)?.[1] ?? "";
export function chapterOrder(entries:JournalEntry[],tree:boolean) {
  const depth=new Map<string,number>(), results:JournalEntry[]=[];
  if (!tree) return {results:entries,depth};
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
