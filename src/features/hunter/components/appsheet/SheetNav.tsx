import type { CharacterSheetPanel } from "../character-sheet/CharacterSheetHome";
import { CharacterSheetIcon, type CharacterSheetIconName } from "../character-sheet/CharacterSheetIcons";

export type OpenSheet = (page: CharacterSheetPanel, entry?: string) => void;

export function SheetLink({ open, page, entry, icon, label, accessibleName }: {
  open: OpenSheet;
  page: CharacterSheetPanel;
  entry?: string;
  icon: CharacterSheetIconName;
  label: string;
  accessibleName?: string;
}) {
  return <LedgerAction icon={icon} label={label} accessibleName={accessibleName} onClick={() => open(page, entry)} />;
}

/** A ledger row with an arrow, for any in-book destination. */
export function LedgerAction({ icon, label, accessibleName, onClick }: {
  icon: CharacterSheetIconName;
  label: string;
  accessibleName?: string;
  onClick: () => void;
}) {
  return <button type="button" className="ledger-action" aria-label={accessibleName ?? label} onClick={onClick}>
    <CharacterSheetIcon name={icon} /><span>{label}</span>
    <svg className="ledger-arrow" viewBox="0 0 28 14" fill="none" stroke="currentColor" aria-hidden="true">
      <path d="M2 7h23m-7-6 7 6-7 6M14 4l3 3-3 3" />
    </svg>
  </button>;
}
