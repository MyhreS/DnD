import {attackTag,heading,legendRule} from "../lib/layout";
import { BoardButton } from "../../board/Board";
import { useRef, useState } from "react";
import { move, type profile } from "../lib/profile";
import { useProfileFit } from "../hooks/useProfileFit";

type Sheet = ReturnType<typeof profile>;
type Details = [string,string[]][];
function Detail({ detail, close }: { detail: Details; close: () => void }) {
  return <>
    <header>GM reference<button type="button" onClick={close}>Close</button></header>
    {detail.map(([label, lines], i) => <section key={i}><h3>{label}</h3>
      {lines.map((line, j) => <p key={j}>{line}</p>)}</section>)}
  </>;
}

export function StatBody({ sheet, enemyId, name }: { sheet: Sheet; enemyId:string; name:string }) {
  const modal = useRef<HTMLDialogElement>(null);
  const [detail, setDetail] = useState<Details>([]);
  const content = useProfileFit();
  function open(data: Details) {
    setDetail(data);
    if (modal.current) {
      modal.current.showModal();
      modal.current.scrollTop = 0;
    }
  }
  const facts = sheet.defences.flatMap(([label,value])=>{
    if(label!=="Immunities") return [[label,value]];
    const parts=value.split(/,\s*/);
    const condition=/mesmeri|fright|possess|poisoned|prone|paraly|stunn|blinded|deafened|incapacitated|exhaust|grappled|restrained|unconscious|charmed/i;
    return [["Damage immunity",parts.filter(p=>!condition.test(p)).join(", ")],["Condition immunity",parts.filter(p=>condition.test(p)).join(", ")]].filter(p=>p[1]);
  });
  const limits = sheet.references.find(([title])=>title==="ATTACK LIMITS");
  return <>
    {sheet.info.length>0 && <div className="beast-facts field-info">{sheet.info.map(([k,v])=>
      <button key={k} type="button" onClick={()=>open([[k,[v]]])}><b>{k}</b> {v}</button>)}</div>}
    {facts.length > 0 && <div className="beast-facts">{facts.map(([label, value], i) =>
      <button key={i} type="button" data-defence={label} onClick={() => open(sheet.stats.map(([key, text]) => [key, [text]]))}><b>{label}</b> {value}</button>)}</div>}
    <div ref={content} className="beast-rules">
      {sheet.sections.map(([title, lines]) => <section key={title} data-kind={title}>
        <h3>{heading(title,sheet)}
          {title==="ACTIONS" && limits && <button type="button" className="cj-link" onClick={()=>open([limits])}> Attack limits</button>}
        </h3>
        {title==="LEGENDARY ACTIONS" && <p className="legend-note">{legendRule}</p>}
        {lines.map((line,i) => {
          const { title: label, body, short } = move(line);
          const mode=attackTag(title,line);
          const recharge=line.match(/\brecharge\s+([1-6](?:[–-][1-6])?)(?!\d)/i)?.[1];
          const icon=mode==="Ranged"?"◎":mode==="Melee"?"⚔":"⚔";
          const brief = (s:string)=>s.replace(/([+−-]\d+) to hit/ig,"$1 Hit").replace(/(?:Melee|Ranged) Weapon Attack:\s*/ig,"");
          const highlight=(s:string)=>brief(s).split(/([+−-]\d+ Hit|\b(?:STR|DEX|CON|INT|WIS|CHA)\s+DC\s*\d+|\bDC\s*\d+(?:\s+(?:STR|DEX|CON|INT|WIS|CHA))?|\b\d+d\d+(?:\s*[+-]\s*\d+)?|\b\d+\s*ft\.|\b(?:success|failure|fail|save)\b)/gi)
            .map((part,j)=>j%2?<strong key={j} style={{color:/Hit|ft\./i.test(part)?"#9fd5ee":/DC|save|success/i.test(part)?"#e7c684":"#ffab91"}}>{part}</strong>:part);
          return <button key={i} type="button" data-mode={mode} className="beast-line" onClick={() => open([[label || title,[body]]])}>
            {mode && <small className="hit-tag">{icon} {mode}</small>}
            {recharge && <strong style={{color:"#f4ca78"}}>↻ {recharge} </strong>}
            {label.startsWith("Unique · ") && <small style={{color:"#efbeff",background:"#4a2758",padding:"2px 5px",borderRadius:4}}>◆ Unique </small>}
            {label && <b>{label.replace(/^Unique · /,"").replace(/\s*\(recharge\s+[1-6](?:[–-][1-6])?\)/i,"")} </b>}
            <span className="move-body">{highlight(body)}</span>
            <span className="move-summary">{highlight(short)}{body !== short && " ›"}</span>
          </button>;
        })}
      </section>)}
    </div>
    <div className="beast-supplement">
      {sheet.references.filter(([title]) => ["TACTICS","DM USE","LOOT","STORY","AWARD"].includes(title))
        .map(([title,lines]) => <button type="button" key={title} onClick={() => open([[title==="TACTICS"?title:heading(title,sheet),lines]])}>{heading(title,sheet)}</button>)}

      {!!(sheet.references.length || sheet.rows.length) && <button type="button"
        onClick={() => open([...sheet.sections,...sheet.references].map(([k,v])=>[heading(k,sheet),v]))}>Full notes</button>}
    </div>
    <dialog ref={modal} className="ref-modal beast-modal">
      {detail[0]?.[0]==="TACTICS" && <BoardButton label="Tactics to GM screen" tile={{id:"tactics:enemy:"+enemyId,title:name+" · Tactics",text:detail[0][1].join("\n\n")}}/>}
      <Detail detail={detail} close={() => modal.current?.close()} />
    </dialog>
  </>;
}
