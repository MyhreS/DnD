import type { InputHTMLAttributes, ReactNode } from "react";

/** A labelled checkbox in the realm look: a gold-bordered square with a gold
 * check mark, replacing the grey native box. The real `<input type="checkbox">`
 * stays in place (restyled, not hidden), so focus, keyboard and screen readers
 * behave natively and every input prop passes through.
 *
 *   <RealmCheckbox checked={showAc} onChange={(e) => setShowAc(e.target.checked)}>
 *     Show AC to players
 *   </RealmCheckbox>
 *
 * Plain markup can use `<label className="realm-check"><input type="checkbox" /> …</label>`. */
export function RealmCheckbox({
  children,
  className,
  ...input
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { children?: ReactNode }) {
  return (
    <label className={className ? `realm-check ${className}` : "realm-check"}>
      <input type="checkbox" {...input} />
      {children && <span className="realm-check-label">{children}</span>}
    </label>
  );
}
