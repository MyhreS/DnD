import {useContext,useState} from "react";
import {Find,Sources,useMaterials} from "../../board/Find";
import {BoardButton} from "../../board/Board";
import {parentId} from "../lib/chapters";
import {limits,type JournalEntry} from "../lib/entries";
import {useShelf} from "../../reference/model";

export function ChapterTools({entry,change}:{entry:JournalEntry;change?:(notes:string)=>void}){
  const source=useContext(Sources);
  const shelf=useShelf();
  const [expanded,toggle]=useState(false);
  const [error,report]=useState("");
  const links=Array.from(entry.notes.matchAll(/^@material (.+)$/gm),m=>m[1]);
  const library=useMaterials(!!links.length && (expanded||!change));
  const parent=parentId(entry.notes);
  function allowed(e:JournalEntry){
    const seen=new Set([entry.id]);
    let next:JournalEntry|undefined=e;
    while(next){
      if(seen.has(next.id))return false;
      seen.add(next.id);
      next=source?.saved.get(parentId(next.notes));
    }
    return e.kind!=="note";
  }
  function update(ids:string[],above=parent){
    const text=entry.notes.replace(/^@(material|parent) .+\n?/gm,"");
    const extra=text.match(/^@(icon|rank) .+$/gm)??[];
    const meta=[...extra,...(above?["@parent "+above]:[]),...ids.map(id=>"@material "+id)];
    const value=meta.length?text.replace(/^@(icon|rank) .+$/gm,"").trimEnd()+"\n\n"+meta.join("\n"):text.trimEnd();
    if(value.length>limits.notes)return report("This chapter is full. Split it before attaching more.");
    report("");change?.(value);
  }
  if(!change&&!links.length)return null;
  return <details className="chapter-tools" open={expanded||!change} onToggle={e=>toggle(e.currentTarget.open)}>
    <summary>{change?"Parent chapter & materials":"Chapter materials"} · {links.length}</summary>
    {expanded && change && <>
      <label>Parent chapter <select value={parent} onChange={e=>update(links,e.target.value)}>
        <option value="">Top level</option>
        {Array.from(source?.saved.values()??[]).filter(allowed).sort((a,b)=>a.title.localeCompare(b.title))
          .map(p=><option key={p.id} value={p.id}>{p.title}</option>)}
      </select></label>
      <Find attach open={tile=>{
        if(tile.id==="journal:"+entry.id||links.includes(tile.id))return report("Already here.");
        update([...links,tile.id]);
      }}/>
      <small>Save the entry to keep changes. Linked pages and artwork stay private.</small>
      {error&&<p role="alert">{error}</p>}
    </>}
    {(expanded||!change)&&links.map((id,i)=>{
      const match=library.find(r=>r.tile.id===id);
      const file=id.startsWith("image:")?shelf.files.get(id.slice(6)):undefined;
      return <div key={i} className="chapter-link">
        {match?<BoardButton tile={match.tile} label={match.tile.title+" · "+match.type}/>:<span>Unavailable material</span>}
        {file&&<button type="button" onClick={()=>shelf.show(file)}>Show players</button>}
        {change&&<>
          <button type="button" aria-label="Move up" disabled={!i} onClick={()=>{const list=links.slice();list.splice(i,1);list.splice(i-1,0,id);update(list);}}>↑</button>
          <button type="button" aria-label="Move down" disabled={i===links.length-1} onClick={()=>{const list=links.slice();list.splice(i,1);list.splice(i+1,0,id);update(list);}}>↓</button>
          <button type="button" onClick={()=>update(links.filter((_,j)=>i!==j))}>Unlink</button>
        </>}
      </div>;
    })}
  </details>;
}
