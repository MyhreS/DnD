import { useId, useState, type ReactNode, type KeyboardEvent } from "react";

/** Keep page state and input values when moving between adjacent sheets. */
export function SheetSections({ label, sections, initial }: {
  label: string;
  initial?: string;
  sections: Record<string, ReactNode>;
}) {
  const [active, setActive] = useState(() => Math.max(0, Object.keys(sections).indexOf(initial ?? "")));
  const id = useId();
  const entries = Object.entries(sections);
  function select(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = entries.length;
    const next = {
      ArrowLeft: (index + count - 1) % count,
      ArrowRight: (index + 1) % count,
      Home: 0,
      End: count - 1,
    }[event.key];
    if (next === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    setActive(next);
    document.getElementById(id + "-tab-" + next)?.focus();
  }

  return <>
    <div role="tablist" className="sheet-sections" aria-label={label}>
      {entries.map(([name], index) => (
        <button key={name} type="button" role="tab" aria-selected={index === active}
          id={id + "-tab-" + index} aria-controls={id + "-page-" + index}
          tabIndex={index === active ? 0 : -1} onKeyDown={(event) => select(event, index)}
          onClick={() => setActive(index)}>{name}</button>
      ))}
    </div>
    {entries.map(([name, content], index) => (
      <div className="sheet-section" key={name} hidden={index !== active} role="tabpanel"
        id={id + "-page-" + index} aria-labelledby={id + "-tab-" + index}>
        {content}
      </div>
    ))}
  </>;
}
