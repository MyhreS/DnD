import type { KeyboardEvent, ReactNode } from "react";

/** One ruled journal page: the decorative leaf title, a lined textarea and a
 * quiet status footer. Shared by the personal journal and session notes. */
export function JournalLeaf({ id, title, value, onChange, placeholder, readOnly, footer, field, testId, maxLength, onKeyDown, children }: {
  id: string;
  title: string;
  value: string;
  onChange: (text: string) => void;
  placeholder: string;
  readOnly: boolean;
  footer: ReactNode;
  field?: string;
  testId?: string;
  maxLength?: number;
  onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  children?: ReactNode;
}) {
  return <>
    <label className="leaf-title" htmlFor={id}>{title}</label>
    {children}
    <textarea data-f={field} data-testid={testId} className="ledger-notes" id={id} placeholder={placeholder}
      readOnly={readOnly} value={value} maxLength={maxLength} onKeyDown={onKeyDown}
      onChange={event => onChange(event.currentTarget.value)} />
    <div className="ledger-notes-footer">{footer}</div>
  </>;
}
