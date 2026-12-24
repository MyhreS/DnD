import { useShelf } from "../../reference/model";
import { useState } from "react";
import { handoutLimit } from "../lib/session";

export function HandoutComposer({ showText, audience }: { showText: (text: string) => void; audience: string }) {
  const [draft, setDraft] = useState("");
  const { scope } = useShelf();
  const [status, report] = useState("");
  async function save() {
    report("Saving…");
    try {
      const { addJournalEntries } = await import("@/api/campaignJournal");
      await addJournalEntries(scope,[{id:crypto.randomUUID().replaceAll("-","").slice(0,20),kind:"scene",
        title:"Handout · "+draft.trim().split("\n")[0].slice(0,55),notes:draft,
        createdAt:0,updatedAt:0,pinned:false,handout:draft}]);
      report("Saved to Journal.");
    } catch { report("Could not save. Try again."); }
  }
  return (
    <div className="desk-share">
      <label htmlFor="desk-handout">Player handout</label>
      <textarea id="desk-handout" maxLength={handoutLimit}
        aria-label="Handout text" autoComplete="off" value={draft} placeholder="Write a message for the table…"
        onChange={event => { setDraft(event.currentTarget.value); report(""); }} />
      <div className="desk-display-heading">
        <span role="status">{status || audience}</span>
        <button className="btn" type="button" disabled={scope.preview || !draft.trim() || status==="Saving…"} onClick={()=>void save()}>Save to Journal</button>
        <button className="btn btn-primary" type="button" disabled={!draft.trim()}
          onClick={() => showText(draft)} aria-description={audience}>Show handout</button>
      </div>
    </div>
  );
}
