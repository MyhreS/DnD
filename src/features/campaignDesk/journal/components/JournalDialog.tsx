import { useId, useRef, useState } from "react";
import { useJournalDialog } from "../hooks/useJournalDialog";
import { kinds, type EntryText, type JournalEntry } from "../lib/entries";
import { downloadFile, JournalFileError, journalVolumes, readJournalFile } from "../lib/files";
import { Mark } from "./JournalArt";

export type JournalAction =
  | { type: "import" }
  | { type: "export"; entries: JournalEntry[]; current: JournalEntry }
  | { type: "delete" | "discard"; entry: JournalEntry };

interface DialogProps {
  action: JournalAction;
  cancel: () => void;
  onRemove: (entry: JournalEntry) => void;
  onImport: (items: EntryText[]) => void;
}

export function JournalDialog({ action, cancel, onRemove, onImport }: DialogProps) {
  const dialog = useJournalDialog();
  const title = useId();
  const heading = {
    import: "Import entries",
    export: "Export journal",
    discard: "Discard changes?",
    delete: "Delete entry?",
  }[action.type];
  return (
    <dialog ref={dialog} className="cj-dialog" aria-labelledby={title} onCancel={cancel}>
      <header>
        <h2 id={title}>{heading}</h2>
        <button type="button" className="cj-link" aria-label="Close" onClick={cancel}>×</button>
      </header>
      {action.type === "import" ? (
        <ImportForm cancel={cancel} onImport={onImport} />
      ) : action.type === "export" ? (
        <ExportForm entries={action.entries} current={action.current} />
      ) : (
        <>
          <p className="cj-dialog-title">{action.entry.title.trim() || "Untitled entry"}</p>
          <p>{action.type === "delete"
            ? "The saved entry will move to this browser’s Recycle bin for 30 days."
            : "Your unsaved changes to this entry will be lost."}</p>
          <footer>
            <button type="button" className="btn btn-ghost" onClick={cancel}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={() => onRemove(action.entry)}>
              {action.type === "delete" ? "Delete entry" : "Discard"}
            </button>
          </footer>
        </>
      )}
    </dialog>
  );
}

function ImportForm({ cancel, onImport }: Pick<DialogProps, "cancel" | "onImport">) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [items, setItems] = useState<EntryText[]>([]);
  const [error, setError] = useState("");
  async function read(file: File) {
    setReading(true);
    setError("");
    setItems([]);
    try {
      setItems(await readJournalFile(file));
    } catch (reason) {
      setError(reason instanceof JournalFileError ? reason.message : "Couldn’t open this file. Try another.");
    } finally {
      setReading(false);
    }
  }
  return (
    <>
      {!items.length ? (
        <>
          <p>Choose a file up to 4 MB. A .txt file becomes one private note.</p>
          <p>Use a journal export or a JSON list with a title and notes for each entry. You can include kind, handout and pinned.</p>
        </>
      ) : (
        <>
          <p>Each entry will be added as a new copy. Existing entries stay unchanged.</p>
          <ul className="cj-file-list desktop-list" aria-label="Entries to import">
            {items.map((item, index) => (
              <li key={index}><b>{kinds[item.kind].name}</b> · {item.title}</li>
            ))}
          </ul>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <input hidden type="file" aria-label="Journal file" ref={fileInput} accept=".json,.txt,application/json,text/plain"
        onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void read(file);
        }} />
      <footer>
        <button type="button" className="btn btn-ghost" onClick={cancel}>Cancel</button>
        {items.length ? (
          <button type="button" className="btn btn-primary" onClick={() => onImport(items)}>
            Add {items.length} {items.length === 1 ? "entry" : "entries"}
          </button>
        ) : (
          <button type="button" className="btn btn-primary" disabled={reading} onClick={() => fileInput.current?.click()}>
            {reading ? "Reading…" : "Choose file"}
          </button>
        )}
      </footer>
    </>
  );
}

function ExportForm({ entries, current }: { entries: JournalEntry[]; current: JournalEntry }) {
  const volumes = journalVolumes(entries);
  return (
    <>
      <p>These downloads contain private notes. Keep them somewhere safe.</p>
      <div className="cj-file-list desktop-list">
        {volumes.map((content, index) => (
          <button type="button" className="cj-row" key={index}
            onClick={() => downloadFile(content, volumes.length === 1 ? "campaign-journal.json" : "campaign-journal-" + (index + 1) + ".json")}>
            <Mark name="export" />
            <span>
              <strong>{volumes.length === 1 ? "Saved entries" : "Volume " + (index + 1) + " of " + volumes.length} · JSON</strong>
              <small>Includes handouts and pins. Excludes unsaved edits.</small>
            </span>
          </button>
        ))}
        {!!current.notes.trim() && (
          <button type="button" className="cj-row" onClick={() => downloadFile(current.notes, "journal-notes.txt")}>
            <Mark name="export" />
            <span>
              <strong>Private notes · TXT</strong>
              <small>{current.title.trim() || "Untitled entry"} · Includes current edits.</small>
            </span>
          </button>
        )}
      </div>
    </>
  );
}
