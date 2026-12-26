import {CombatLine} from "./CombatLine";
import {heading,legendRule} from "../lib/layout";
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
          const {title:label}=move(line);
          return <button key={i} type="button" className="beast-line" onClick={() => open([[label||title,[move(line).body]]])}>
            <CombatLine kind={title} line={line}/>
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
