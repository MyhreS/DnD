import { useModalDialog } from "@/hooks/common/useModalDialog";
import { LevelSeal } from "../appsheet/HunterInsignia";
import { createPortal } from "react-dom";

export interface UpgradeSummary {
  level: number;
  /** The level before this upgrade, when it moved up several at once. */
  fromLevel?: number;
  /** [label, before, after] for every value that changed. */
  changes: Array<[string, string, string]>;
  features: string[];
}

/** Full-screen "you levelled up" moment after saving an upgrade: what was
 * reached and what it gave, so there is no doubt it worked. */
export function CharacterSheetUpgradeCelebration({ summary, onClose }: { summary: UpgradeSummary; onClose: () => void }) {
  const dialog = useModalDialog(onClose);
  const moved = summary.fromLevel == null || summary.level > summary.fromLevel;
  return createPortal(
    <div className="upgrade-celebration" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="upgrade-celebration-card" ref={dialog} role="dialog" aria-modal="true" aria-labelledby="upgrade-celebration-title" tabIndex={-1}>
        <LevelSeal level={summary.level} fraction={1} />
        <small>{summary.fromLevel != null && summary.level - summary.fromLevel > 1 ? `Upgrade saved · ${summary.level - summary.fromLevel} levels` : "Upgrade saved"}</small>
        <h2 id="upgrade-celebration-title">{moved ? "Level " + summary.level + " reached!" : "Choices saved"}</h2>
        {summary.changes.length > 0 && <ul className="upgrade-celebration-gains">{summary.changes.map(([label, before, after]) => <li key={label}><span>{label}</span><b>{before} → {after}</b></li>)}</ul>}
        {summary.features.length > 0 && <p className="upgrade-celebration-features"><b>New:</b> {summary.features.join(", ")}</p>}
        <p className="upgrade-celebration-done">Review your gains any time in level history.</p>
        <button type="button" onClick={onClose} data-dialog-initial-focus>Continue</button>
      </section>
    </div>,
    document.body,
  );
}
