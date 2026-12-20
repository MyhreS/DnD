import type { ReactNode } from "react";
import { Sigil } from "./icons";
import "./state-panel.css";

/** One realm-styled panel for loading, empty, error and first-run states:
 * a gold-framed veil with an emblem (or a kindling line while busy), a
 * display-font title, a line of copy and the next action. */
export function StatePanel({
  eyebrow,
  title,
  children,
  actions,
  busy = false,
  alert = false,
  className = "",
  titleId,
  emblem,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  /** Shows the kindling line instead of the emblem and announces as status. */
  busy?: boolean;
  /** Announce the panel as an alert (errors). */
  alert?: boolean;
  className?: string;
  titleId?: string;
  /** Replaces the default sigil, e.g. a chapter's own mark (the Bestiary's
   * beast). Pass `null` for no emblem. Ignored while `busy`. */
  emblem?: ReactNode;
}) {
  const mark = emblem === undefined
    ? <Sigil className="state-emblem" width={64} height={64} aria-hidden="true" />
    : emblem && <span className="state-emblem" aria-hidden="true">{emblem}</span>;
  return (
    <section
      className={("state-panel " + className).trim()}
      role={busy ? "status" : alert ? "alert" : undefined}
      aria-busy={busy || undefined}
      aria-labelledby={titleId}
    >
      {busy ? <span className="state-kindle" aria-hidden="true" /> : mark}
      {eyebrow && <p className="state-eyebrow">{eyebrow}</p>}
      <h1 className="state-title" id={titleId}>{title}</h1>
      {children}
      {actions && <div className="state-actions">{actions}</div>}
    </section>
  );
}

/** A full-screen painted backdrop for states shown outside the app chrome. */
export function StateScreen({ children }: { children: ReactNode }) {
  return <main className="state-screen">{children}</main>;
}
