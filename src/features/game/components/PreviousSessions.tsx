import { useId, useState } from "react";
import { createPortal } from "react-dom";
import { JournalLeaf } from "@/features/hunter/components/appsheet/JournalLeaf";
import { useCharacterSheetSessionNotes } from "@/features/hunter/hooks/useCharacterSheetSessionNotes";
import { useModalDialog } from "@/hooks/common/useModalDialog";
import { sessionDay } from "../lib/previousSessions";
import type { Game, SessionNote } from "@/types";
import "./previous-sessions.css";

const day = (at: number) => new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" }).format(new Date(at));
const stamp = (at: number) => at
  ? new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(at))
  : "";

/** The page reads oldest first, as the table wrote it. */
function transcript(notes: SessionNote[]) {
  return [...notes].reverse().map(note => `${note.authorName}${note.createdAt ? " · " + stamp(note.createdAt) : ""}\n${note.body}`).join("\n\n");
}

/** A compact, collapsed list of the campaign's finished sessions. Each opens
 * its shared notes on a read-only journal page. */
export function PreviousSessions({ sessions }: { sessions: Game[] }) {
  const [open, setOpen] = useState<Game | null>(null);
  const [listed, setListed] = useState(false);
  if (!sessions.length) return null;
  return <>
    <details className="previous-sessions" open={listed} onToggle={event => setListed(event.currentTarget.open)}>
      <summary><i>Previous</i> sessions <span>{sessions.length}</span></summary>
      <ol>
        {sessions.map(session => <li key={session.id}>
          <button type="button" onClick={() => { setListed(false); setOpen(session); }}>
            <time dateTime={new Date(sessionDay(session)).toISOString()}>{day(sessionDay(session))}</time>
            <strong>{session.title}</strong>
          </button>
        </li>)}
      </ol>
    </details>
    {open && <SessionNotesDialog session={open} onClose={() => setOpen(null)} />}
  </>;
}

function SessionNotesDialog({ session, onClose }: { session: Game; onClose: () => void }) {
  const ref = useModalDialog(onClose);
  const id = useId();
  const { notes, error } = useCharacterSheetSessionNotes(session.id);
  return createPortal(
    <div className="confirm-dialog-backdrop previous-session-backdrop" role="presentation"
      onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section ref={ref} className="confirm-dialog previous-session" role="dialog" aria-modal="true"
        aria-labelledby={id + "-title"} tabIndex={-1}>
        <JournalLeaf id={id + "-title"} title={session.title} value={transcript(notes)} onChange={() => {}}
          placeholder="No notes were kept in this session." readOnly testId="previous-session-notes"
          footer={<>
            <small role={error ? "alert" : undefined}>{error || "Finished session · read only"}</small>
            <button type="button" className="btn btn-ghost" data-dialog-initial-focus onClick={onClose}>Close</button>
          </>}>
          <small className="previous-session-day">{day(sessionDay(session))} · DM {session.dmName}</small>
        </JournalLeaf>
      </section>
    </div>,
    document.body,
  );
}
