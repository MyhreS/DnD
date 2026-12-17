import { useRef, useSyncExternalStore } from "react";
import { MediaMark } from "../../media/MediaMark";
import type { DisplaySession } from "../lib/session";
import type { Cue } from "../lib/queue";
import "../queue.css";

function destination({ channel, media }: Cue) {
  if (channel === "screen") return media.kind === "image" ? "Image" : "Video";
  return { music: "Music", ambience: "Ambience", effect: "Sound effect" }[channel];
}

/** Only the DM sees the order, the titles and the upcoming cue. */
export function QueueBar({ session, pausePreview }: { session: DisplaySession; pausePreview: () => void }) {
  const { queue } = session;
  const { items, pending } = useSyncExternalStore(queue.subscribe, queue.snapshot);
  const dialog = useRef<HTMLDialogElement>(null);
  const next = items[0];
  if (!next) return null;
  const busy = pending !== null;
  const action = next.media.kind === "image" ? "Show next" : "Play next";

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
        <span>{busy ? "Loading…" : destination(next)}</span>
        <strong dir="auto" title={next.media.title}>{next.media.title}</strong>
      </div>
      <button type="button" className="queue-send" onClick={busy ? () => session.stop(next.channel) : send}>
        {busy ? "Cancel cue" : action}
      </button>
      <dialog ref={dialog} className="queue-dialog" aria-label="Media queue">
        <header>
          <h2>Media queue</h2>
          <button type="button" className="game-text-button" onClick={() => dialog.current?.close()}>Close</button>
        </header>
        <p>Send one file at a time. The queue clears when you leave or reload this campaign.</p>
        <ol>
          {items.map((item, index) => (
            <li key={item.id}>
              <span aria-hidden="true">{index + 1}</span>
              <MediaMark name={item.media.kind} />
              <div>
                <strong dir="auto">{item.media.title}</strong>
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
          <button type="button" className="btn btn-primary" disabled={busy} onClick={send}>{action}</button>
        </footer>
      </dialog>
    </aside>
  );
}
