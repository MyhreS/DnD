import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useModalDialog } from "@/hooks/common/useModalDialog";

export interface RulesEntry {
  name: string;
  /** "Hunter Warden, level 5" */
  source?: string;
  facts?: string[];
  rules: string;
}

/** A row the player taps to read the full rules text behind it. */
export function RulesButton({ entry, className, children }: { entry: RulesEntry; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className={className} aria-label={`${entry.name}: show the rules`} onClick={() => setOpen(true)}>{children}</button>
    {open && <RulesSheet entry={entry} onClose={() => setOpen(false)} />}
  </>;
}

function RulesSheet({ entry, onClose }: { entry: RulesEntry; onClose: () => void }) {
  const dialogRef = useModalDialog(onClose);
  const host = document.querySelector(".character-sheet-modal") ?? document.body;
  return createPortal(
    <div className="sheet-explain-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section ref={dialogRef} className="sheet-explain die-use-rules" role="dialog" aria-modal="true" aria-labelledby="die-use-rules-title" tabIndex={-1}>
        <header>
          <small>{entry.source ?? "Rules"}</small>
          <h2 id="die-use-rules-title">{entry.name}</h2>
          <button type="button" className="sheet-explain-close" aria-label="Close" data-dialog-initial-focus onClick={onClose}>×</button>
        </header>
        {entry.facts && entry.facts.length > 0 && <p className="die-use-rules-facts">{entry.facts.join(" · ")}</p>}
        {entry.rules.split(/\n{2,}/).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </section>
    </div>,
    host,
  );
}
