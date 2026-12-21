import { useState, type FormEvent } from "react";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useCharacterSessions } from "../../hooks/useCharacterSessions";
import { useCharacterSheetSessionNotes } from "../../hooks/useCharacterSheetSessionNotes";
import { useScrollMore } from "../../hooks/useScrollMore";
import { JournalLeaf } from "./JournalLeaf";
import type { HunterCard } from "@/types";

const stamp = (at: number) => at
  ? new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(at))
  : "Just now";

/** The table's shared log for the live session, in the player's session panel.
 * Entries are attributed and immutable, so a note is added rather than edited.
 * Finished sessions are read from Previous sessions on the Play menu. */
export function SessionNotesLeaf({ id, card, readOnly, sessionId, addLabel }: {
  id: string; card: HunterCard; readOnly: boolean;
  /** The session the panel is showing. */
  sessionId: string;
  addLabel: string;
}) {
  const user = useAuthStore((state) => state.user);
  const member = useAuthStore((state) => state.member);
  const { sessions, error: sessionsError } = useCharacterSessions(card);
  // Set when Add was pressed with nothing written, so the footer can say why.
  const [empty, setEmpty] = useState(false);
  const selected = sessions.find((s) => s.id === sessionId) ?? null;
  const { notes, body, setBody, sending, error, submit } = useCharacterSheetSessionNotes(selected?.id ?? null);
  const writable = Boolean(selected && selected.status !== "ended" && !readOnly && user?.uid);
  const { ref: notesBox, more } = useScrollMore();
  const authorName = member?.firstName || user?.displayName || card.ownerName || "Someone";

  function add(event?: FormEvent) {
    event?.preventDefault();
    if (!body.trim()) {
      setEmpty(true);
      document.getElementById(id)?.focus();
      return;
    }
    if (writable && user?.uid) void submit(user.uid, authorName);
  }

  const placeholder = !selected ? "No session yet. Notes open once this hunter joins a session."
    : writable ? "What should the table remember?" : "This session has ended. Its notes are kept below.";
  const status = sessionsError || error || (sending ? "Saving…" : empty && !body.trim() ? "Write a note first" : !selected ? "No session yet"
    : selected.status === "ended" ? "Finished session · read only" : "Shared with the table");

  return <form className="ledger-session-notes" onSubmit={add}>
    <JournalLeaf id={id} title="Session notes" value={body} onChange={setBody} placeholder={placeholder}
      readOnly={!writable} maxLength={2000} testId="appsheet-session-notes"
      onKeyDown={(event) => { if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) add(); }}
      footer={<>
        <small role={sessionsError || error ? "alert" : undefined} aria-live="polite">{status}</small>
        {writable && <button type="submit" className="ledger-session-add" disabled={sending}>{addLabel}</button>}
      </>} />
    {selected && <section ref={notesBox} className="ledger-list" aria-label="Notes from this session" aria-live="polite"
      data-more={more || undefined} tabIndex={notes.length ? 0 : undefined}>
      {notes.length ? notes.map((note) => <article key={note.id}>
        <small><strong>{note.authorName}</strong> · <time dateTime={note.createdAt ? new Date(note.createdAt).toISOString() : undefined}>{stamp(note.createdAt)}</time></small>
        <p>{note.body}</p>
      </article>) : <small>No notes in this session yet.</small>}
    </section>}
  </form>;
}
