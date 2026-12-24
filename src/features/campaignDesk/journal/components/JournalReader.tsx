import { Sources } from "../../board/Find";
import { useContext, Fragment, useMemo, useRef, useState, type ReactNode } from "react";
import { RealmSelect } from "@/components/RealmSelect";

// Only text, headings, emphasis, lists and pipe tables. No remote assets,
// links or HTML in a private note, even when pasted from another source.
function emphasis(text: string) {
  return text.split(/(\*\*[^*\n]+\*\*)/g).map((s, i) =>
    i % 2 ? <strong key={i}>{s.slice(2,-2)}</strong> : s);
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
    if (/^@(parent|material) /.test(line) || !line.trim()) { i++; continue; }
    if(line.startsWith("@shop ")) {
      blocks.push(<button key={key} type="button" className="btn" onClick={()=>load?.(line)}>Load shop in Controls</button>);
      i++; continue;
    }
    const voice = line.match(/^(Read aloud|Scene|Dialogue|Option|GM note|GM):\s*(.*)$/i);
    if (voice) {
      const tint:Record<string,string>={"read aloud":"#f2cd84",scene:"#8bc5ce",dialogue:"#caa8ee",option:"#9fce90",gm:"#ec9186","gm note":"#ec9186"};
      const color=tint[voice[1].toLowerCase()];
      blocks.push(<div key={key} style={{borderLeft:"3px solid "+color,padding:"8px 12px",background:color+"10",marginBottom:8}}>
        <b style={{color}}>{voice[1]}</b>{' '}{emphasis(voice[2])}</div>);
      i++;continue;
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
    while(i<lines.length && lines[i].trim() && !/^@(parent|material) /.test(lines[i]) && !/^(Read aloud|Scene|Dialogue|Option|GM note|GM):/i.test(lines[i]) && !/^(#{1,4}|[-*]|\d+\.)\s/.test(lines[i]) && !tableHead(lines,i)) {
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
  const [current,select]=useState(-1);
  function jump(index:number) {
    const el=body.current;
    const target=el?.querySelector<HTMLElement>('[data-line="'+index+'"]');
    if (!el) return;
    el.scrollTop=target ? target.offsetTop-8 : 0;
    select(index);
  }
  return <div className="jr">
    {topics.length>1 && <nav aria-label="Jump to section">
      <button type="button" aria-label="Back to top" onClick={()=>jump(-1)}>↑</button>
      {topics.length<=12 && topics.map(({label,index})=><button key={index} type="button"
        aria-pressed={current===index} onClick={()=>jump(index)}>{label}</button>)}
      <RealmSelect aria-label="Jump to section" value={current} onChange={e=>jump(Number(e.target.value))}>
        <option value={-1}>Jump to section…</option>
        {topics.map(({label,index})=><option key={index} value={index}>{label}</option>)}
      </RealmSelect>
    </nav>}
    <div ref={body} className="jr-body" tabIndex={0} role="region" aria-label="Formatted private notes">
      {blocks.length?blocks:<p>No private notes yet.</p>}
    </div>
  </div>;
}
