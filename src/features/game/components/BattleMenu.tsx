import { useId, type ReactNode } from "react";

/** Native popovers stay in the top layer above a scrolling roster. They close
 * on Escape or a tap outside, including when another row's tools open. */
export function BattleMenu({ trigger, label, className, children }: {
  trigger: ReactNode;
  label: string;
  className: string;
  children: (close: () => void) => ReactNode;
}) {
  const id = useId();
  const close = () => document.getElementById(id)?.hidePopover();
  return <>
    <button type="button" className="battle-options" aria-label={label} title={label} popoverTarget={id}>
      {trigger}
    </button>
    <div id={id} popover="auto" className={`battle-popover ${className}`}>
      {children(close)}
    </div>
  </>;
}
