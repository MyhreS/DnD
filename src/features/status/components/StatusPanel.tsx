import type { ReactNode } from "react";

/** A gold-framed board section: small-caps heading, then a list that scrolls on
 * its own on a wide screen (the `desktop-list` revealTurn follows). */
export function StatusPanel({ title, meta, label, className, children }: {
  title: string;
  meta?: string;
  label: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <section className={`status-panel ${className}`} aria-label={label}>
      <h2 className="status-panel-title">
        {title}
        {meta && <span>{meta}</span>}
      </h2>
      <div className="status-list desktop-list" tabIndex={0}>{children}</div>
    </section>
  );
}
