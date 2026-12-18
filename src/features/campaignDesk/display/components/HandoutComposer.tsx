import { useState } from "react";
import { handoutLimit } from "../lib/session";

export function HandoutComposer({ showText, audience }: { showText: (text: string) => void; audience: string }) {
  const [draft, setDraft] = useState("");
  return (
    <div className="desk-share">
      <label htmlFor="desk-handout">Player handout</label>
      <textarea id="desk-handout" maxLength={handoutLimit}
        aria-label="Handout text" autoComplete="off" value={draft} placeholder="Write a message for the table…"
        onChange={event => setDraft(event.currentTarget.value)} />
      <div className="desk-display-heading">
        <span>{audience}</span>
        <button className="btn btn-primary" type="button" disabled={!draft.trim()}
          onClick={() => showText(draft)} aria-description={audience}>Show handout</button>
      </div>
    </div>
  );
}
