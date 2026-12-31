import { Recovery } from "./components/Recovery";
import { chapterOrder } from "./lib/chapters";
import { useShelf } from "../reference/model";
import { useState } from "react";
import type { CampaignScope } from "../types";
import { JournalDialog, type JournalAction } from "./components/JournalDialog";
import { JournalEditor } from "./components/JournalEditor";
import { JournalIndex, JournalWelcome } from "./components/JournalIndex";
import { type useJournal, useJournalPosition } from "./hooks/useJournal";
import { newestFirst, type EntryKind } from "./lib/entries";
import { hasConflict, journalPages } from "./store/journal";
import "./journal.css";

interface JournalProps {
  notes?: boolean;
  scope: CampaignScope;
  book: ReturnType<typeof useJournal>;
  onPrepare?: (id: string) => void;
  prepared: ReadonlySet<string>;
  audience: string;
  onPresent: (text: string) => void;
}

export function CampaignJournal(props: JournalProps) {
  const { uid, worldId, preview } = props.scope;
  return <JournalBook key={JSON.stringify([preview, uid, worldId])} {...props} />;
}

function JournalBook({ notes, book, scope, audience, onPresent, prepared, onPrepare }: JournalProps) {
  const shelf = useShelf();
  const { journal, state, retry } = book;
  const [recovery, showRecovery]=useState(false);
  const [query, setQuery] = useState("");

  const [action, setAction] = useState<JournalAction | null>(null);
  const entries = chapterOrder(journalPages(state).filter(e => (e.kind === "note") === !!notes),true).results;
  const selected = entries.find(item => item.id === state.selected);
  const active = selected ?? entries[0];
  const dirty = active && state.drafts.has(active.id);
  const reading = !!selected && state.reading;
  const spread = useJournalPosition(selected, reading);

  function start(kind: EntryKind,parent?:string) {
    setQuery("");

    journal.start(notes ? "note" : kind === "note" ? "scene" : kind,parent);
  }

  if (shelf.loading) return <p role="status">Opening journal…</p>;
  const startActions = {
    busy: !!state.busy, start, onRecovery:()=>showRecovery(true), onImport: () => setAction({ type: "import" }),
  };
  if (state.phase !== "ready") {
    return (
      <section className="cj-book cj-wait desk-panel" aria-label="Campaign journal">
        {state.phase === "loading" ? <p role="status">Opening the journal…</p> : (
          <>
            <p role="alert">Couldn’t open this journal. Check your connection and try again.</p>
            <button type="button" className="btn btn-ghost" onClick={retry}>Try again</button>
          </>
        )}
      </section>
    );
  }

  return (
    <section className="cj-book desk-panel" aria-label="Campaign journal">
      {book.backupFailed && <p role="alert">Browser backup unavailable. Export your saved entries now.</p>}
      {recovery && <Recovery scope={scope} book={book} close={()=>showRecovery(false)} />}
      {state.error && <p role="alert">{state.error}</p>}
      {state.incomplete && <p role="alert">Some entries couldn’t be read. Exports will omit them.</p>}
      {!active ? <JournalWelcome {...startActions} /> : (
        <div className="cj-spread" ref={spread} data-reading={reading}>
          <JournalIndex move={(entry,notes)=>{journal.edit(entry,{notes});if(!state.drafts.has(entry.id))void journal.save(entry.id)}} {...startActions} entries={entries} drafts={state.drafts}
            foldKey={JSON.stringify([scope.uid,scope.worldId,scope.preview,!!notes])}
            active={active} query={query} setQuery={setQuery} open={journal.open} importing={state.busy === "import"}
            canExport={!!state.saved.size || !!active.notes.trim()}
            onExport={() => setAction({
              type: "export", entries: [...state.saved.values()].sort(newestFirst), current: active,
            })} />
          <JournalEditor start={start} notesOnly={!!notes} key={active.id} entry={active} journal={journal}
            preview={scope.preview} draft={dirty} conflict={hasConflict(state, active.id)}
            busy={state.busy} audience={audience} onPresent={onPresent}
            saved={prepared.has(active.id)} onPrepare={onPrepare}
            onRemove={() => setAction({ type: dirty ? "discard" : "delete", entry: active })} />
        </div>
      )}
      {action && (
        <JournalDialog action={action} cancel={() => setAction(null)}
          onRemove={entry => {
            setAction(null);
            void journal.remove(entry);
          }}
          onImport={items => {
            setAction(null);
            setQuery("");

            void journal.add(items);
          }} />
      )}
    </section>
  );
}
