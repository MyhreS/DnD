/** The unmissable "you have something to do" banner for an unfinished level
 * upgrade: what is needed, in words, and one button that goes there. */
export function CharacterSheetActionNeeded({ newLevel, currentLevel, missing, onAct, onDismiss }: {
  newLevel: number | null;
  /** The saved level, so a jump of several levels can say so. */
  currentLevel: number;
  missing: string[];
  onAct: () => void;
  /** Lets the player put the banner away for now (the front page only). */
  onDismiss?: () => void;
}) {
  if (newLevel == null && missing.length === 0) return null;
  const gained = newLevel != null ? newLevel - currentLevel : 0;
  const title = newLevel == null ? `Finish your level: ${missing.join(" and ")}`
    : gained > 1 ? `${gained} levels are ready: ${currentLevel} → ${newLevel}` : `Level ${newLevel} is ready`;
  if (onDismiss) {
    return <div className="ledger-upgrade" role="status">
      <button data-haptic="light" type="button" onClick={onAct} title={title}>
        <svg viewBox="0 0 40 44" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="m5 26 15-13 15 13-15-6zM9 34l11-9 11 9-11-4z" fill="currentColor" fillOpacity=".35" />
          <path d="M20 2v8M4 12l7 4M0 22h4m32 0h4m-11-6 7-4M10 7l4 5m12 0 4-5M20 33l3 4-3 5-3-5Z" />
        </svg>
        <span><strong>{newLevel != null ? "Upgrade now" : "Choose now"}</strong>
          <small>{newLevel != null ? `Level ${currentLevel} → ${newLevel}` : "Finish level " + currentLevel}</small>
          {newLevel == null && <span className="visually-hidden">{missing.join(" and ")}</span>}
        </span>
      </button>
      <button type="button" aria-label="Hide for now — level up later from Insight & Level" onClick={onDismiss}>
        <svg viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16" /></svg>
      </button>
    </div>;
  }
  const detail = newLevel != null
    ? gained > 1
      ? `You have earned ${gained} new levels. One upgrade takes you all the way to level ${newLevel}: it walks through each level's gains and choices${missing.length ? `, including ${missing.join(" and ")}` : ""}, then you save once.`
      : `You have earned a new level. Open the upgrade to see what you gain${missing.length ? ` and choose ${missing.join(" and ")}` : ""}, then save.`
    : `Your current level still needs ${missing.length === 1 ? "this choice" : "these choices"} before it is complete.`;
  return <section className="character-sheet-action-needed" role="alert" aria-live="polite">
    <span className="character-sheet-action-icon" aria-hidden="true">!</span>
    <div><small>Action needed</small><strong>{title}</strong><p>{detail}</p></div>
    <button data-haptic="light" type="button" onClick={onAct}>{newLevel != null ? "Upgrade now" : "Choose now"} <span aria-hidden="true">→</span></button>
  </section>;
}
