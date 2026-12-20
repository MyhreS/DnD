import { BoardButton } from "../../board/Board";
import { useRef, useState } from "react";
import { move, type profile } from "../lib/profile";
import { useProfileFit } from "../hooks/useProfileFit";

type Sheet = ReturnType<typeof profile>;
type Details = [string,string[]][];
function Detail({ detail, close }: { detail: Details; close: () => void }) {
  return <>
    <header>DM reference<button type="button" onClick={close}>Close</button></header>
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
  return <>
    {sheet.stats.length > 0 && <div className="beast-facts">{sheet.stats.map(([label, value], i) =>
      <button key={i} type="button" onClick={() => open(sheet.stats.map(([key, text]) => [key, [text]]))}><b>{label}</b> {value}</button>)}</div>}
    <div ref={content} className="beast-rules">
      {sheet.rows.map(([title, lines]) => <section key={title}>
        <h3>{title}</h3>
        {lines.map((line,i) => {
          const { title: label, body, short } = move(line);
          return <button key={i} type="button" className="beast-line" onClick={() => open([[label || title,[body]]])}>
            {label && <b>{label} </b>}
            <span className="move-body">{body}</span>
            <span className="move-summary">{short}{body !== short && " ›"}</span>
          </button>;
        })}
      </section>)}
    </div>
    <div className="beast-supplement">
      {sheet.references.filter(([title]) => ["TACTICS","DM USE","LOOT","STORY","AWARD"].includes(title))
        .map(([title,lines]) => <button type="button" key={title} onClick={() => open([[title,lines]])}>{title}</button>)}

      {!!(sheet.references.length || sheet.rows.length) && <button type="button"
        onClick={() => open([...sheet.rows,...sheet.references])}>Full notes</button>}
    </div>
    <dialog ref={modal} className="ref-modal beast-modal">
      {detail[0]?.[0]==="TACTICS" && <BoardButton label="Tactics to DM screen" tile={{id:"tactics:enemy:"+enemyId,title:name+" · Tactics",text:detail[0][1].join("\n\n")}}/>}
      <Detail detail={detail} close={() => modal.current?.close()} />
    </dialog>
  </>;
}
