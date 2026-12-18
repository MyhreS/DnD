import { useRef, useSyncExternalStore } from "react";
import { Mark } from "../../journal/components/JournalArt";
import { MediaMark } from "../../media/MediaMark";
import type { DisplaySession } from "../lib/session";
import type { Cue } from "../lib/queue";
import "../queue.css";

function destination({ channel, media }: Cue) {
  if (media.kind === "handout") return "Handout";
  if (channel === "screen") return media.kind === "image" ? "Image" : "Video";
  return { music: "Music", ambience: "Ambience", effect: "Sound effect" }[channel];
}

interface Props {
  session: DisplaySession;
  pausePreview: () => void;
  audience: string;
  compact?: boolean;
}

/** Only the DM sees the order, the titles and the upcoming cue. */
export function QueueBar({ session, pausePreview, audience, compact }: Props) {
  const { queue } = session;
  const { items, pending } = useSyncExternalStore(queue.subscribe, queue.snapshot);
  const dialog = useRef<HTMLDialogElement>(null);
  const next = items[0];
  if (!next) return compact ? <p className="queue-empty">Queue empty</p> : null;
  const busy = pending !== null;
  const action = next.media.kind === "image" || next.media.kind === "handout" ? "Show next" : "Play next";

  function send() {
    dialog.current?.close();
    pausePreview();
    queue.next(session.cue);
  }

  return (
    <aside className="desk-queue" aria-label="Media queue">
      <button type="button" className="queue-open" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.65" fill="none" aria-hidden="true">
          <path d="M3 5h18M3 12h10M3 19h10m3-10 6 5-6 5Z" />
        </svg>
        Queue ({items.length})
      </button>
      <div className="queue-next" aria-live="polite" aria-atomic="true">
        <span>{busy ? "Loading…" : "Next · " + destination(next)}</span>
        <strong dir="auto" title={next.media.title}>{next.media.title}</strong>
      </div>
      <button type="button" className="queue-send" onClick={busy ? () => session.stop(next.channel) : send}
        aria-description={busy ? "Keep this item in the queue" : audience}
        title={busy ? "Keep this item in the queue" : action + " · " + audience}>
        {busy ? "Cancel cue" : action}
        {!busy && <small aria-hidden="true">{audience}</small>}
      </button>
      <dialog ref={dialog} className="queue-dialog" aria-label="Media queue">
        <header>
          <h2>Media queue</h2>
          <button type="button" className="game-text-button" onClick={() => dialog.current?.close()}>Close</button>
        </header>
        <p>Private until you send each item. Handouts keep the text you queued. Leaving or reloading clears the queue.</p>
        <ol>
          {items.map((item, index) => (
            <li key={item.id}>
              <span aria-hidden="true">{index + 1}</span>
              {item.media.kind === "handout" ? <Mark name="handout" /> : <MediaMark name={item.media.kind} />}
              <div>
                {item.media.kind === "handout"
                  ? <details><summary dir="auto">{item.media.title}</summary><p dir="auto">{item.media.text}</p></details>
                  : <strong dir="auto">{item.media.title}</strong>}
                <small>{destination(item)}{index === 0 && (busy ? " · Loading…" : " · Up next")}</small>
              </div>
              <button type="button" disabled={!index || busy} aria-label={"Move up " + item.media.title}
                onClick={() => queue.move(item.id, -1)}>↑</button>
              <button type="button" disabled={index === items.length - 1 || busy} aria-label={"Move down " + item.media.title}
                onClick={() => queue.move(item.id, 1)}>↓</button>
              <button type="button" disabled={pending === item.id} aria-label={"Remove from queue " + item.media.title}
                onClick={() => {
                  if (items.length === 1) dialog.current?.close();
                  queue.remove(item.id);
                }}>×</button>
            </li>
          ))}
        </ol>
        <footer>
          <span>{audience}</span>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={send} aria-description={audience}>{action}</button>
        </footer>
      </dialog>
    </aside>
  );
}
