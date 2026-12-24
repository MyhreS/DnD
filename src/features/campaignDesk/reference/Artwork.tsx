import { BoardButton } from "../board/Board";
import { useRef, useState } from "react";
import type { CampaignMedia } from "../types";
import { useMediaPreview } from "../media/hooks/useMediaPreview";
import { isMap, useShelf } from "./model";
import { RealmSelect } from "@/components/RealmSelect";

export function Artwork({ ids, compact = false, onChoice }: { ids: string[]; compact?: boolean; onChoice?:(id:string)=>void }) {
  const { files } = useShelf();
  const options = ids.flatMap(id => {
    const file = files.get(id);
    return file && file.kind === "image" && !isMap(file) ? [file] : [];
  });
  const [index, setIndex] = useState(0);
  const active = options[index] || options[0];
  if (!active) return null;
  return <div className={"art-choice" + (compact ? " small-art" : "")}>
    <Portrait key={active.id} file={active} options={options} select={n=>{setIndex(n);onChoice?.(options[n].id);}} compact={compact} />
  </div>;
}

function Portrait({ file, options, select, compact }: { compact:boolean;
  file: CampaignMedia; options: CampaignMedia[]; select: (index: number) => void;
}) {
  const { scope, audience, show } = useShelf();
  const { url, error, retry, unsupported } = useMediaPreview(scope, file);
  const modal = useRef<HTMLDialogElement>(null);
  const index = options.findIndex(option => option.id === file.id);
  const switcher = options.length > 1 && <div className="art-switcher">
    <button type="button" aria-label="Previous artwork" onClick={() => select((index + options.length - 1) % options.length)}>‹</button>
    <RealmSelect value={index} aria-label="Choose artwork" onChange={event => select(Number(event.target.value))}>
      {options.map((f, i) => <option key={f.id} value={i}>{i + 1} / {options.length} · {f.title}</option>)}
    </RealmSelect>
    <button type="button" aria-label="Next artwork" onClick={() => select((index + 1) % options.length)}>›</button>
  </div>;
  function present() {
    modal.current?.close();
    show(file);
  }
  const reveal = <button type="button" className="art-send" title={audience} aria-description={audience}
    disabled={!url || !!error} onClick={present}>Show players{audience.includes("live") || audience.startsWith("Live") ? " · Live" : ""}</button>;
  return <>
    {error ? <button type="button" onClick={retry}>Retry artwork</button> :
      <button className="art-open" type="button" disabled={!url} onClick={() => modal.current?.showModal()}
        aria-label="Enlarge artwork privately" title={file.title}>
        {url ? <img src={url} alt={file.title} onError={unsupported} /> : "Loading…"}
      </button>}
    {switcher}
    {!compact && <BoardButton label="Image to GM screen" tile={{id:"image:"+file.id,title:file.title,pictures:[file.id]}}/>}
    {reveal}
    <dialog className="ref-modal art-modal" ref={modal}>
      <header><span>Private preview · {file.title}</span>
        <button type="button" onClick={() => modal.current?.close()}>Close</button></header>
      {url && <img alt={file.title} src={url} />}
      <footer><BoardButton tile={{id:"image:"+file.id,title:file.title,pictures:[file.id]}}/><small>{audience}</small>{reveal}</footer>
    </dialog>
  </>;
}
