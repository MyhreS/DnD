import type { SelectHTMLAttributes } from "react";

/** A closed `<select>` in the realm look: veil fill, gold hairline, square
 * corners and a gold chevron instead of the platform arrow. It is a plain
 * select underneath (every prop passes through, including `ref` in React 19),
 * so forms, `onChange` and the desktop themed menu (`lib/themedSelects`) keep
 * working, and touch devices still get the native picker.
 *
 *   <RealmSelect aria-label="Filter items" value={kind} onChange={(e) => setKind(e.target.value)}>
 *     <option value="">All items</option>
 *   </RealmSelect>
 *
 * Plain markup can use the same look with `className="realm-select"`. */
export function RealmSelect({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={className ? `realm-select ${className}` : "realm-select"} />;
}
