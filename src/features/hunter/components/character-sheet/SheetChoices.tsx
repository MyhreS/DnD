import { useId, useState } from "react";

type Option<T extends string> = { value: T; label: string; detail?: string };

/** A single decision. Keep short lists in sight and make long ones searchable.
 * Native radio controls provide one tab stop and arrow-key selection. */
export function SheetChoices<T extends string>({ label, options, value, onChange, compact, disabled, match, placeholder }: {
  label: string;
  options: readonly Option<T>[];
  value: T | "";
  onChange: (value: T) => void;
  compact?: boolean;
  disabled?: boolean;
  match?: (option: Option<T>, search: string) => boolean;
  placeholder?: string;
}) {
  const name = useId();
  const [search, setSearch] = useState("");
  const selected = options.find(option => option.value === value);
  const filter = search.trim().toLowerCase();
  const searchable = options.length > 8;
  const visible = searchable && filter ? options.filter(option =>
    match ? match(option, filter) : (option.label + " " + (option.detail || "")).toLowerCase().includes(filter)) : options;

  if (disabled) return <div className="sheet-choice-value"><span>{label}</span><strong>{selected?.label ?? "None"}</strong></div>;
  return <fieldset className="sheet-choices" data-compact={compact || undefined}>
    <legend>{label}</legend>
    {searchable && <div className="sheet-choice-filter">
      <input type="search" aria-label={"Search " + label} placeholder={placeholder ?? "Search choices"} value={search}
        onChange={event => setSearch(event.currentTarget.value)} />
      <span className="appsheet-visually-hidden" role="status">{visible.length + " choices"}</span>
    </div>}
    <div className="sheet-choice-options">
      {visible.map(option => <label key={option.value}>
        <input type="radio" data-haptic name={name} value={option.value} aria-label={option.label}
          checked={value === option.value} onChange={() => onChange(option.value)} />
        <span>{option.label}{option.detail && <small>{option.detail}</small>}</span>
      </label>)}
      {!visible.length && <p role="status">No matching choices.</p>}
    </div>
  </fieldset>;
}
