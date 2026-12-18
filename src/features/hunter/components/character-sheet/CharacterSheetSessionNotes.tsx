import { useState, type FormEvent } from "react";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useCharacterSessions } from "@/features/hunter/hooks/useCharacterSessions";
import { useCharacterSheetSessionNotes } from "@/features/hunter/hooks/useCharacterSheetSessionNotes";
import { SheetChoices } from "./SheetChoices";
import type { Game, HunterCard } from "@/types";

function sessionDate(game: Game): string {
  const timestamp = game.endedAt ?? game.startedAt ?? game.createdAt;
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" }).format(new Date(timestamp));
}

function noteTime(createdAt: number): string {
  if (!createdAt) return "Just now";
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(createdAt));
}

export function CharacterSheetSessionNotes({ card, readOnly }: { card: HunterCard; readOnly: boolean }) {
  const user = useAuthStore((state) => state.user);
  const member = useAuthStore((state) => state.member);
  const { sessions, error: sessionsError } = useCharacterSessions(card);
  const [chosenId, setChosenId] = useState("");
  const selected = sessions.find((session) => session.id === chosenId) ?? sessions[0] ?? null;
  const { notes, body, setBody, sending, error, submit } = useCharacterSheetSessionNotes(selected?.id ?? null);
  const authorName = member?.firstName || user?.displayName || card.ownerName || "Someone";
  const writable = Boolean(selected && selected.status !== "ended" && !readOnly && user?.uid);

  function addNote(event: FormEvent) {
    event.preventDefault();
    if (user?.uid) void submit(user.uid, authorName);
  }

  if (!sessions.length) return <section className="character-sheet-session-empty">
    <h3>No sessions yet</h3>
    <p>Session notes will appear here once this hunter joins a session.</p>
    {sessionsError && <small role="alert">{sessionsError}</small>}
  </section>;

  return <div className="character-sheet-session-notes">
    <div className="character-sheet-session-picker">
      {sessions.length > 1 ? <SheetChoices label="Session" value={selected?.id ?? ""} onChange={setChosenId}
        options={sessions.map(session => ({ value: session.id, label: session.title, detail: sessionDate(session) }))} />
        : <h3>{sessions[0].title} · {sessionDate(sessions[0])}</h3>}
      {selected && <small>{selected.status === "ended" ? "Finished session · notes are read-only" : "Current session · shared with the table"}</small>}
    </div>

    {writable && <form className="character-sheet-session-compose" onSubmit={addNote}>
      <label htmlFor={`character-sheet-session-note-${selected?.id}`}>Add to this session</label>
      <textarea id={`character-sheet-session-note-${selected?.id}`} value={body} maxLength={2000} rows={3} placeholder="What should the table remember?" onChange={(event) => setBody(event.target.value)} />
      <footer><span>{body.length}/2000</span><button className="sheet-primary" type="submit" disabled={!body.trim() || sending}>{sending ? "Saving…" : "Add note"}</button></footer>
    </form>}

    {(sessionsError || error) && <p className="character-sheet-session-error" role="alert">{sessionsError || error}</p>}
    <section className="character-sheet-session-history" aria-label="Notes from selected session" aria-live="polite">
      <header><span>Session record</span><small>{notes.length} {notes.length === 1 ? "note" : "notes"}</small></header>
      {notes.length ? notes.map((note) => <article key={note.id}>
        <header><strong>{note.authorName}</strong><time dateTime={note.createdAt ? new Date(note.createdAt).toISOString() : undefined}>{noteTime(note.createdAt)}</time></header>
        <p>{note.body}</p>
      </article>) : <p>No notes have been added to this session yet.</p>}
    </section>
  </div>;
}
