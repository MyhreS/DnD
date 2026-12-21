import { breakdownFor } from "../../lib/calculationBreakdowns";
import { carryLoad, loadHeadline, loadHeadroom } from "../../lib/carryLoad";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { ExplainValue } from "../character-sheet/CharacterSheetExplain";
import "./carry-load.css";

/** One line under Speed on the Hunter page: what you carry and the band it
 * puts you in, with this hunter's limit. Tap for every band's limit. */
export function LedgerLoad() {
  const { card } = useCharacterAutomation();
  const load = carryLoad(card);
  const room = loadHeadroom(load);
  const next = load.condition.maxLb == null ? ` · ${room.lb} lb over` : ` · ${room.lb} lb to ${room.next}`;
  const speed = load.condition.speedDelta ? ` · ${load.condition.speedDelta > 0 ? "+" : "−"}${Math.abs(load.condition.speedDelta)} ft speed` : "";
  return <ExplainValue className="ledger-load" breakdown={breakdownFor(card, "weightCondition")}>
    <small>Load</small>
    <span>Carrying <b>{load.weight} lb</b> · <strong data-band={load.condition.label}>{loadHeadline(load)}</strong>{speed}{next}</span>
  </ExplainValue>;
}
