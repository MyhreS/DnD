import { breakdownFor } from "../../lib/calculationBreakdowns";
import { BAND_SHORT, carryLoad, loadHeadroom, loadPosition } from "../../lib/carryLoad";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { ExplainValue } from "../character-sheet/CharacterSheetExplain";
import { HunterInsignia } from "./HunterInsignia";
import "./carry-load.css";

/** "39.7", "40" — one decimal at most, never a trailing ".0". */
const lb = (value: number) => String(Math.round(value * 10) / 10);

/** The Hunter page's load, drawn like Hit points and Madness: what you carry
 * against this band's limit, a four-band gauge, and the room to the next
 * band. Tap for every band's limit and effect. */
export function LedgerLoad() {
  const { card } = useCharacterAutomation();
  const load = carryLoad(card);
  const room = loadHeadroom(load);
  const over = load.condition.maxLb == null;
  const limit = load.condition.maxLb ?? load.capacity;
  const position = loadPosition(load);
  const share = 100 / load.bands.length;
  const band = over ? "Over capacity" : BAND_SHORT[load.condition.label] ?? load.condition.label;
  const speed = load.condition.speedDelta ? `${load.condition.speedDelta > 0 ? "+" : "−"}${Math.abs(load.condition.speedDelta)} ft` : "";
  const next = over ? `${lb(room.lb)} lb over` : `${lb(room.lb)} lb to ${room.band ? BAND_SHORT[room.next] ?? room.next : "capacity"}`;
  return <ExplainValue className={`ledger-load ledger-load-${over ? "over" : load.bands.findIndex((b) => b.label === load.condition.label)}`}
    breakdown={breakdownFor(card, "weightCondition")}>
    <HunterInsignia name="load" />
    <span>Load</span>
    <b>{lb(load.weight)}<span> / {lb(limit)} lb</span></b>
    <i aria-hidden="true">
      {load.bands.map((entry, index) => <span key={entry.label}>
        <span style={{ width: `${Math.max(0, Math.min(100, (position - index * share) / share * 100))}%` }} />
      </span>)}
    </i>
    <small><strong>{band}</strong>{[speed, next].filter(Boolean).map((part) => ` · ${part}`).join("")}</small>
  </ExplainValue>;
}
