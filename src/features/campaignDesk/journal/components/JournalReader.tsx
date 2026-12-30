import { Sources } from "../../board/Find";
import { useContext, Fragment, useMemo, useRef, useState, type ReactNode } from "react";
import { RealmSelect } from "@/components/RealmSelect";

// Only text, headings, emphasis, lists and pipe tables. No remote assets,
// links or HTML in a private note, even when pasted from another source.
function emphasis(text:string,depth=0):ReactNode {
  if(depth>=8)return text;
  const tokens:ReactNode[]=[];
  let end=0;
  for(const hit of text.matchAll(/\[(mark|red|gold|green|blue|purple|small|large)\](.*?)\[\/\1\]|\*\*([^*\n]+)\*\*/g)){
    const at=hit.index!;
    tokens.push(text.slice(end,at));
    tokens.push(hit[1]?<span key={at} className={"jr-"+hit[1]}>{emphasis(hit[2],depth+1)}</span>
      :<strong key={at}>{emphasis(hit[3],depth+1)}</strong>);
    end=at+hit[0].length;
  }
  return [...tokens,text.slice(end)];
}
function cells(line: string) {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(s => s.trim());
}
function tableHead(lines: string[], i: number) {
  if (!lines[i].includes("|") || !lines[i+1]?.includes("|") || !lines[i+1].includes("---")) return;
  const keys = cells(lines[i]), marks = cells(lines[i+1]);
  if (keys.length < 2 || marks.length !== keys.length || marks.some(m => !/^:?-{3,}:?$/.test(m))) return;
  return { keys, align: marks.map(m => m.endsWith(":") ? (m.startsWith(":") ? "center" : "right") : "left") };
}

function parse(notes: string, load?: (value:string)=>void) {
  const lines = notes.replace(/\r\n?/g,"\n").split("\n");
  const blocks: ReactNode[] = [];
  const topics: {label:string; index:number}[] = [];
  for (let i=0; i<lines.length;) {
    const line=lines[i], key=i;
    if (/^@(parent|material|icon|rank) /.test(line)) { i++; continue; }
    if (!line.trim()) { blocks.push(<div key={key} aria-hidden="true" style={{height:"1lh"}}/>); i++;continue; }
    if(line.startsWith("@shop ")) {
      blocks.push(<button key={key} type="button" className="btn" onClick={()=>load?.(line)}>Load shop in Controls</button>);
      i++; continue;
    }
    const part=(text:string)=>text.match(/^(Read aloud|Scene|Dialogue|Option|GM note|GM|Lore note|Handout|P-option|NPC speak|NPC answer|NPC knows)(?: ([^:]+))?:[ \t]?(.*)$/i);
    const group=(tag:string)=>/^(Read aloud|Scene|NPC speak)$/i.test(tag)?"Read aloud":
      /^(P-option|Option|NPC answer|NPC knows|Dialogue)$/i.test(tag)?"Dialogue tree":/^gm/i.test(tag)?"GM note":/^handout$/i.test(tag)?"Handout":"Lore note";
    const voice=part(line);
    if(voice){
      const kind=group(voice[1]), color=({"Read aloud":"#f2cd84","Dialogue tree":"#d2adee","GM note":"#ef948a","Lore note":"#91cbee","Handout":"#90deb3"})[kind];
      const rows:ReactNode[]=[],copy:string[]=[];
      let last="";
      while(i<lines.length){
        if(!lines[i].trim()){
          let j=i+1;while(j<lines.length&&!lines[j].trim())j++;
          const next=j<lines.length&&part(lines[j]);
          if(!next || group(next[1])!==kind)break;
          rows.push(<div key={i} aria-hidden="true" style={{height:(j-i)+"lh"}}/>);
          while(i<j){copy.push("");i++}continue;
        }
        const row=part(lines[i]);
        if(!row||group(row[1])!==kind)break;
        const [,tag,speaker,body]=row;
        const who=speaker?.replaceAll("**","").trim();
        const label=/^(option|p-option)$/i.test(tag)?"P-option":/knows/i.test(tag)?who+" knows":who||"";
        rows.push(<div key={i} className={label&&last&&label!==last?"jr-new-speaker":""}>{label&&(label!==last||label==="P-option")&&<strong style={{color:label==="P-option"?"#9cdbc3":/knows/i.test(tag)?"#95ccff":"#eed3af"}}>{label} · </strong>}{emphasis(body)}</div>);
        last=label;copy.push(body);i++;

      }
      blocks.push(<div key={key} className="jr-voice" data-voice={kind.toLowerCase()} style={{borderLeft:"3px solid "+color,padding:"8px 12px",background:color+"10",marginBottom:8}}>
        {kind==="Handout"&&<button type="button" className="cj-link" style={{float:"right"}} onClick={async e=>{
          const button=e.currentTarget;
          try{await navigator.clipboard.writeText(copy.join("\n").replace(/\*\*|\[\/?(mark|red|gold|green|blue|purple|small|large)\]/g,""));button.textContent="Copied"}catch{button.textContent="Select text to copy"}
        }}>Copy handout</button>}
        <b style={{color}}>{kind}</b>{rows}</div>);
      continue;
    }
    const heading=line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      const label=heading[2].replace(/\*\*/g,"");
      if (heading[1].length<=2) topics.push({label,index:i});
      blocks.push(<h3 key={key} data-line={key} className={heading[1].length>2?"sub":""}>{label}</h3>);
      i++; continue;
    }
    const table=tableHead(lines,i);
    if (table) {
      i+=2;
      const rows:string[][]=[];
      while (i<lines.length && lines[i].includes("|")) {
        const values=cells(lines[i]);
        if (values.length!==table.keys.length) break;
        rows.push(values); i++;
      }
      const label=topics.at(-1)?.label || "Reference";
      blocks.push(<div key={key} className="jr-table" tabIndex={0} role="region" aria-label={label+" table"}>
        <table aria-label={label}>
          <thead><tr>{table.keys.map((s,j)=><th key={j} scope="col" style={{textAlign:table.align[j]}}>{emphasis(s)}</th>)}</tr></thead>
          <tbody>{rows.map((row,k)=><tr key={k}>{row.map((s,j)=>j===0
            ? <th key={j} scope="row" style={{textAlign:table.align[j]}}>{emphasis(s)}</th>
            : <td key={j} style={{textAlign:table.align[j]}}>{emphasis(s)}</td>)}</tr>)}</tbody>
        </table>
      </div>);
      continue;
    }
    const point=line.match(/^(\d+\.|[-*])\s+(.+)$/);
    if(point) {
      blocks.push(<div key={key} className="jr-point"><b>{point[1].length===1?"•":point[1]}</b><div>{emphasis(point[2])}</div></div>);
      i++;continue;
    }
    const paragraph=[line];
    i++;
    while(i<lines.length && lines[i].trim() && !/^@(parent|material|icon|rank) /.test(lines[i]) && !part(lines[i]) && !lines[i].startsWith("@shop ") && !/^(#{1,4}|[-*]|\d+\.)\s/.test(lines[i]) && !tableHead(lines,i)) {
      paragraph.push(lines[i++]);
    }
    blocks.push(<p key={key}>{paragraph.map((s,k)=><Fragment key={k}>{k>0 && <br/>}{emphasis(s)}</Fragment>)}</p>);
  }
  return {blocks, topics};
}

export function JournalReader({ notes }:{ notes:string }) {
  const sources = useContext(Sources);
  const {blocks,topics}=useMemo(()=>{
    const names = sources?.enemies.filter(e=>!e.archived).map(e=>e.name.split(" - ")[0].replace(/ \(.*$/, "").trim())
      .filter(n=>n.length>2).sort((a,b)=>b.length-a.length).map(n=>n.replace(/[.*+?^$()|[\]\\]/g,"\\$&"));
    const re = names?.length ? new RegExp("(?<![\\p{L}\\d])(?:"+names.join("|")+")(?![\\p{L}\\d])","giu") : null;
    const marked = !re ? notes : notes.split("\n").map(l=>l.startsWith("@shop ") || /^#/.test(l) ? l :
      l.split(/(\*\*[^*\n]+\*\*)/g).map((s,i)=>i%2?s:s.replace(re,"**$&**")).join("")).join("\n");
    return parse(marked,sources?.loadShop);
  },[notes,sources]);
  const body=useRef<HTMLDivElement>(null);
  const [font,resize]=useState(17);
  const [spoken,filter]=useState(false);
  const voices=/^(?:Read aloud:|Scene:|NPC speak )/im.test(notes);
  const [current,select]=useState(-1);
  function jump(index:number) {
    const el=body.current;
    const target=el?.querySelector<HTMLElement>('[data-line="'+index+'"]');
    if (!el) return;
    el.scrollTop=target ? target.offsetTop-8 : 0;
    select(index);
  }
  return <div className="jr">
    <div className="jr-controls">
      <button type="button" aria-label="Decrease reading size" disabled={font<=13} onClick={()=>resize(font-2)}>A−</button>
      <button type="button" title="Reset reading size" onClick={()=>resize(17)}>{font} px</button>
      <button type="button" aria-label="Increase reading size" disabled={font>=33} onClick={()=>resize(font+2)}>A+</button>
      {voices&&<button type="button" aria-pressed={spoken} onClick={()=>filter(!spoken)}>{spoken?"All text":"Read aloud only"}</button>}
    </div>
    {topics.length>1 && <nav aria-label="Jump to section">
      <button type="button" aria-label="Back to top" onClick={()=>jump(-1)}>↑</button>
      {topics.length<=12 && topics.map(({label,index})=><button key={index} type="button"
        aria-pressed={current===index} onClick={()=>jump(index)}>{label}</button>)}
      <RealmSelect aria-label="Jump to section" value={current} onChange={e=>jump(Number(e.target.value))}>
        <option value={-1}>Jump to section…</option>
        {topics.map(({label,index})=><option key={index} value={index}>{label}</option>)}
      </RealmSelect>
    </nav>}
    <div ref={body} className="jr-body" style={{fontSize:font}} data-spoken={voices&&spoken} tabIndex={0} role="region" aria-label="Formatted private notes">
      {blocks.length?blocks:<p>No private notes yet.</p>}
    </div>
  </div>;
}
