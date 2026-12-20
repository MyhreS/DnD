import type { ReactNode } from "react";

export type RealmStateKind = "loading" | "empty" | "error";

/** The realm's centred "nothing here yet / loading / something broke" state:
 * a veil panel with gold corner ornaments, an emblem, a display-font title, one
 * line of copy and an optional primary action. It generalises the DM desk's
 * Bestiary/Media/Journal openings so every page shows these states alike.
 *
 *   <RealmState kind="empty" title="Items" emblem={<ItemMark />}
 *     action={<button className="btn btn-primary" onClick={create}>Create item</button>}>
 *     No items in this campaign yet.
 *   </RealmState>
 *
 * `loading` is announced as a polite status (and `aria-busy`), `error` as an
 * alert. Pass `framed={false}` to drop the panel when the host already frames it. */
export function RealmState({
  kind = "empty",
  title,
  children,
  emblem,
  action,
  secondary,
  framed = true,
  headingLevel = 2,
  className,
}: {
  kind?: RealmStateKind;
  /** Display-font heading, e.g. "Bestiary" or "The ink has run". */
  title: ReactNode;
  /** One or two short lines of body copy. */
  children?: ReactNode;
  /** Replaces the default emblem for `kind` (e.g. a chapter's own mark). Pass `null` for none. */
  emblem?: ReactNode;
  /** Primary call to action, usually `<button className="btn btn-primary">`. */
  action?: ReactNode;
  /** A quieter follow-up, e.g. a `.game-text-button` link. */
  secondary?: ReactNode;
  framed?: boolean;
  headingLevel?: 1 | 2 | 3;
  className?: string;
}) {
  const Heading = `h${headingLevel}` as const;
  const mark = emblem === undefined ? <DefaultEmblem kind={kind} /> : emblem;
  const classes = ["realm-state", `realm-state-${kind}`, framed && "realm-state-framed", className].filter(Boolean).join(" ");
  return (
    <section
      className={classes}
      role={kind === "error" ? "alert" : kind === "loading" ? "status" : undefined}
      aria-live={kind === "loading" ? "polite" : undefined}
      aria-busy={kind === "loading" || undefined}
    >
      {mark && <div className="realm-state-emblem" aria-hidden="true">{mark}</div>}
      <Heading className="realm-state-title">{title}</Heading>
      {children && <div className="realm-state-copy">{children}</div>}
      {(action || secondary) && (
        <div className="realm-state-actions">
          {action}
          {secondary}
        </div>
      )}
    </section>
  );
}

/** A gold engraved sigil: a ringed diamond (empty), a turning ring (loading)
 * or a cracked ring (error). Strokes use currentColor, so CSS sets the gold. */
function DefaultEmblem({ kind }: { kind: RealmStateKind }) {
  return (
    <svg viewBox="0 0 96 96" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="48" cy="48" r="40" opacity=".45" />
      {kind === "loading" ? (
        <g className="realm-state-spin">
          <path d="M48 8a40 40 0 0 1 40 40" strokeWidth="2.4" />
          <circle cx="48" cy="8" r="2.6" fill="currentColor" stroke="none" />
        </g>
      ) : (
        <circle cx="48" cy="48" r="31" />
      )}
      {kind === "error" ? (
        <>
          <path d="M48 26v26" strokeWidth="2.6" />
          <circle cx="48" cy="64" r="2.6" fill="currentColor" stroke="none" />
          <path d="M70 21l-7 12 6 4-6 10" opacity=".7" />
        </>
      ) : (
        <>
          <path d="M48 22l14 26-14 26-14-26z" />
          <path d="M48 34l7 14-7 14-7-14z" fill="currentColor" opacity=".35" stroke="none" />
          <path d="M8 48h18M70 48h18" opacity=".7" />
        </>
      )}
    </svg>
  );
}
