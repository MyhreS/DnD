import { useId, useState, type ReactNode } from "react";

type Entry = {
  id: string;
  title: string;
  summary: string;
  detail: ReactNode;
  choice?: { label: string; checked: boolean; disabled: boolean; toggle: () => void };
};

/** A list of rules beside a single readable entry. Filtering the index never
 * loses the chosen rule, and navigating to another resets the reading position. */
export function SheetReader({ label, entries, initial }: {
  label: string;
  entries: Entry[];
  initial?: string;
}) {
  const [current, select] = useState(initial);
  const [search, setSearch] = useState("");
  const id = useId();
  const selected = entries.find(entry => entry.id === current) ?? entries[0];
  if (!selected) return <p className="sheet-empty">No entries yet.</p>;
  const visible = entries.filter(entry =>
    (entry.title + " " + entry.summary).toLowerCase().includes(search.trim().toLowerCase()));
  return <div className="rule-reader">
    <section className="rule-index" aria-label={label}>
      {entries.length > 8 && <input type="search" aria-label={"Search " + label} placeholder={"Search " + label.toLowerCase()}
        value={search} onChange={event => setSearch(event.currentTarget.value)} />}
      <div>
        {visible.map(({ id: entryId, title, summary, choice }) => <div className="rule-row" key={entryId}>
          {choice && <label>
            <input type="checkbox" aria-label={choice.label} checked={choice.checked} disabled={choice.disabled}
              onChange={() => { select(entryId); choice.toggle(); }} />
          </label>}
          <button type="button" aria-pressed={selected.id === entryId} aria-controls={id}
            data-entry={initial === entryId || undefined} onClick={() => select(entryId)}>
            <span><b>{title}</b><small>{summary}</small></span>
            <i aria-hidden="true">›</i>
          </button>
        </div>)}
        {!visible.length && <p role="status">No matching entries.</p>}
      </div>
    </section>
    <article key={selected.id} className="rule-copy" tabIndex={0} id={id} aria-label={selected.title}>
      {selected.detail}
    </article>
  </div>;
}
