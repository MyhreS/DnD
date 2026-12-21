import { useState, type FormEvent } from "react";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useCharacterSessions } from "../../hooks/useCharacterSessions";
import { useCharacterSheetSessionNotes } from "../../hooks/useCharacterSheetSessionNotes";
import { useScrollMore } from "../../hooks/useScrollMore";
import { JournalLeaf } from "./JournalLeaf";
import type { Game, HunterCard } from "@/types";
import { RealmSelect } from "@/components/RealmSelect";

const day = (game: Game) => new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" })
  .format(new Date(game.endedAt ?? game.startedAt ?? game.createdAt));
const stamp = (at: number) => at
  ? new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(at))
  : "Just now";

/** The table's shared log for one session, written on the same ruled leaf as
 * the personal journal. Opens on the given or running session, else the latest one.
 * Entries are attributed and immutable, so a note is added rather than edited. */
export function SessionNotesLeaf({ id, card, readOnly, sessionId, pinned = false, addLabel = "Add to session" }: {
  id: string; card: HunterCard; readOnly: boolean;
  /** Open on this session first, e.g. the live one the page is showing. */
  sessionId?: string;
  /** Stay on that session: no session picker. */
  pinned?: boolean;
  addLabel?: string;
}) {
  const user = useAuthStore((state) => state.user);
  const member = useAuthStore((state) => state.member);
  const { sessions, error: sessionsError } = useCharacterSessions(card);
  const [chosenId, setChosenId] = useState("");
  // Set when Add was pressed with nothing written, so the footer can say why.
  const [empty, setEmpty] = useState(false);
  const selected = sessions.find((s) => s.id === (chosenId || sessionId)) ?? sessions.find((s) => s.status !== "ended") ?? sessions[0] ?? null;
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
      </>}>
      {pinned ? null : sessions.length > 1 ? <RealmSelect className="ledger-session-pick" aria-label="Session" value={selected?.id ?? ""}
        onChange={(event) => setChosenId(event.currentTarget.value)}>
        {sessions.map((s) => <option key={s.id} value={s.id}>{s.title} · {day(s)}</option>)}
      </RealmSelect> : selected && <small className="ledger-session-pick">{selected.title} · {day(selected)}</small>}
    </JournalLeaf>
    {selected && <section ref={notesBox} className="ledger-list" aria-label="Notes from this session" aria-live="polite"
      data-more={more || undefined} tabIndex={notes.length ? 0 : undefined}>
      {notes.length ? notes.map((note) => <article key={note.id}>
        <small><strong>{note.authorName}</strong> · <time dateTime={note.createdAt ? new Date(note.createdAt).toISOString() : undefined}>{stamp(note.createdAt)}</time></small>
        <p>{note.body}</p>
      </article>) : <small>No notes in this session yet.</small>}
    </section>}
  </form>;
}
