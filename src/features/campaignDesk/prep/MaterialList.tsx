import { soundFromVideo, type MediaAudience } from "../display/lib/audience";
import { startAction } from "../media/lib/mediaFiles";
import { DeskChoice } from "../DeskChoice";
import type { CampaignMedia, CueChannel } from "../types";
import { itemKey, type Resource } from "./lib/resources";
import { MaterialArt } from "./MaterialArt";

interface Props {
  rows: Resource[];
  organizing: boolean;
  audience: MediaAudience;
  busy: boolean;
  open: (row: Resource) => void;
  move: (index: number, delta: number) => void;
  remove: (row: Resource) => void;
  show: (text: string) => void;
  cue: (file: CampaignMedia, channel: CueChannel) => void;
  review?: (id: string) => void;
}

export function MaterialList(props: Props) {
  const { rows, organizing, busy, audience, open, move, remove, cue, review, show } = props;
  return (
    <div className="desk-choices prep-materials desktop-list" aria-label="Session materials" role="list">
      {rows.map((row, index) => {
        const { file, handout, plan, title, caption, detail } = row;
        const action = file && startAction(file);
        const readable = !row.missing && !organizing;
        return (
          <div role="listitem" key={itemKey(row.item)} draggable={organizing && !busy}
            style={{borderLeft:"3px solid "+({entry:"#dcb771",note:"#8dbe94",media:"#7eafd5",encounter:"#cb6865",artifact:"#aa94bf"})[row.item.kind]}}
            onDragStart={e=>e.dataTransfer.setData("application/x-material-index",String(index))}
            onDragOver={e=>{if(organizing) e.preventDefault();}}
            onDrop={e=>{e.preventDefault();const from=e.dataTransfer.getData("application/x-material-index");
              if(organizing && !busy && /^\d+$/.test(from) && rows[+from] && +from!==index) move(+from,index-Number(from));}}>
            <DeskChoice title={title} caption={caption} detail={detail} art={<MaterialArt row={row} />}
              disabled={!readable} onClick={() => open(row)} aria-label={"Open " + title}>
              {organizing ? <>
                <button type="button" aria-label={"Move up " + title} disabled={busy || !index} onClick={() => move(index, -1)}>↑</button>
                <button type="button" aria-label={"Move down " + title} disabled={busy || index === rows.length - 1} onClick={() => move(index, 1)}>↓</button>
                <button type="button" aria-label={"Remove " + title} disabled={busy} onClick={() => remove(row)}>Remove</button>
              </> : file && action ? (
                <button type="button" onClick={() => cue(file, action.channel)}
                  disabled={file.kind === "audio" && audience.audio === soundFromVideo}>
                  {action.label}
                  <small>{file.kind === "audio" ? audience.audio : audience.screen}</small>
                </button>
              ) : handout?.trim() ? (
                <button type="button" onClick={() => show(handout)}>Show handout<small>{audience.screen}</small></button>
              ) : plan && review ? (
                <button type="button" onClick={() => review(plan.id)}>Review battle</button>
              ) : null}
            </DeskChoice>
          </div>
        );
      })}
    </div>
  );
}
