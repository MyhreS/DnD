import { weaponAttacks } from "../../lib/hunterAttacks";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { CharacterSheetIcon } from "../character-sheet/CharacterSheetIcons";
import type { OpenSheet } from "./SheetNav";
import "../character-sheet/attacks.css";

/** The Vitals row that opens Attacks, with the main weapon's rolls on it so
 * the numbers are visible before the tap. */
export function LedgerAttacks({ open }: { open: OpenSheet }) {
  const { card } = useCharacterAutomation();
  const [main] = weaponAttacks(card);
  return <button type="button" className="ledger-action ledger-attacks" data-testid="ledger-attacks"
    aria-label={`Attacks: ${main.name}, to hit ${main.toHit.text}, damage ${main.damage.text}`} onClick={() => open("attacks")}>
    <CharacterSheetIcon name="attacks" />
    <span>Attacks</span>
    <small className="ledger-attacks-roll"><span>{main.name}</span><b>{main.toHit.text.replace(/^1d20 ([+−]) /, "$1")}</b><b>{main.damage.text}</b></small>
    <svg className="ledger-arrow" viewBox="0 0 28 14" fill="none" stroke="currentColor" aria-hidden="true">
      <path d="M2 7h23m-7-6 7 6-7 6M14 4l3 3-3 3" />
    </svg>
  </button>;
}
