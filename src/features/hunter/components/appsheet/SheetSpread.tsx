import { useId, useState, type ReactNode } from "react";

interface SpreadProps {
  labels: readonly [string, string] | readonly [string];
  left: ReactNode;
  /** Leave out for a chapter with a single leaf: no side tabs. */
  right?: ReactNode;
  side?: 0 | 1;
  onSideChange?: (side: 0 | 1) => void;
}

/** Both leaves stay mounted as the full sheet folds into the Live games column. */
export function SheetSpread({ labels, left, right, side, onSideChange }: SpreadProps) {
  const [selected, setSelected] = useState<0 | 1>(0);
  const id = useId();
  const current = side ?? selected;

  return (
    <div className="sheet-spread" data-single={right === undefined || undefined}>
      {right !== undefined && <div className="leaf-tabs sheet-sides" role="group" aria-label="Page sections">
        {([0, 1] as const).map((index) => (
          <button
            type="button"
            key={index}
            aria-controls={`${id}-${index}`}
            aria-pressed={current === index}
            onClick={() => {
              setSelected(index);
              onSideChange?.(index);
            }}
          >
            {labels[index]}
          </button>
        ))}
      </div>}
      <section id={`${id}-0`} className="sheet-side" aria-label={labels[0]} data-current={current === 0}>
        {left}
      </section>
      {right !== undefined && <section id={`${id}-1`} className="sheet-side" aria-label={labels[1]} data-current={current === 1}>
        {right}
      </section>}
    </div>
  );
}
