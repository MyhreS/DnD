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
  return <button type="button" className="ledger-action" aria-label={accessibleName ?? label} onClick={() => open(page, entry)}>
    <CharacterSheetIcon name={icon} /><span>{label}</span>
    <svg className="ledger-arrow" viewBox="0 0 28 14" fill="none" stroke="currentColor" aria-hidden="true">
      <path d="M2 7h23m-7-6 7 6-7 6M14 4l3 3-3 3" />
    </svg>
  </button>;
}
