import { JournalReader } from "../journal/components/JournalReader";
import { useState } from "react";
import { SessionDialog } from "@/features/game/components/SessionDialog";
import { prepLimits } from "./lib/materials";
import type { Resource, Written } from "./lib/resources";

interface EditProps {
  item: Written;
  busy: boolean;
  error: string;
  save: (next: Written) => void;
  close: () => void;
}

export function EditMaterial({ item, busy, error, save, close }: EditProps) {
  const [draft, setDraft] = useState(item);
  const kind = draft.kind === "artifact" ? "artifact" : "note";
  return (
    <SessionDialog titleId="prep-edit" className="prep-dialog" busy={busy} onClose={close}>
      <form className="prep-modal" onSubmit={event => {
        event.preventDefault();
        if (!busy && draft.title.trim()) save(draft);
      }}>
        <header>
          <h2 id="prep-edit">{item.title ? "Edit " : "New "}{kind}</h2>
          <button type="button" className="game-text-button" disabled={busy} onClick={close}>Cancel</button>
        </header>
        <div className="prep-fields">
          <label>Name
            <input className="input" value={draft.title} autoFocus maxLength={prepLimits.title}
              autoComplete="off" required onChange={event => setDraft({ ...draft, title: event.target.value })} />
          </label>
          <label>GM notes
            <textarea className="input" value={draft.notes} maxLength={prepLimits.notes} placeholder="Private to you"
              onChange={event => setDraft({ ...draft, notes: event.target.value })} />
          </label>
          <label>Player handout <small>Optional</small>
            <textarea className="input" value={draft.handout} maxLength={prepLimits.handout}
              placeholder="Only this text can be shown to players."
              onChange={event => setDraft({ ...draft, handout: event.target.value })} />
          </label>
        </div>
        {error && <p role="alert">{error}</p>}
        <footer>
          <small>Only you can see the saved {kind}.</small>
          <button type="submit" className="btn btn-primary" disabled={busy || !draft.title.trim()}>Save {kind}</button>
        </footer>
      </form>
    </SessionDialog>
  );
}

interface Props {
  row: Resource;
  audience: string;
  onEdit?: () => void;
  onShow: (text: string) => void;
  onReview?: () => void;
  close: () => void;
}

export function MaterialDetails({ row, audience, onEdit, onShow, onReview, close }: Props) {
  return (
    <SessionDialog titleId="prep-read" className="prep-dialog" busy={false} onClose={close}>
      <section className="prep-modal">
        <header>
          <div><p className="eyebrow">{row.caption}</p><h2 id="prep-read">{row.title}</h2></div>
          <button type="button" className="game-text-button" onClick={close}>Close</button>
        </header>
        <div className="prep-fields">
          <section><h3>GM notes</h3><JournalReader notes={row.notes ?? ""}/></section>
          {row.handout?.trim() && <section><h3>Player handout</h3><p dir="auto">{row.handout}</p></section>}
        </div>
        <footer>
          {onEdit && <button type="button" className="game-text-button" onClick={onEdit}>Edit {row.item.kind}</button>}
          {row.handout?.trim() && <button type="button" className="btn btn-primary"
            onClick={() => { onShow(row.handout!); close(); }}>Show handout · {audience}</button>}
          {onReview && <button type="button" className="btn btn-primary" onClick={onReview}>Review battle</button>}
        </footer>
      </section>
    </SessionDialog>
  );
}
