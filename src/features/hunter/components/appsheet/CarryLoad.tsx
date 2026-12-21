import { breakdownFor } from "../../lib/calculationBreakdowns";
import { BAND_SHORT, carryLoad, headroomSentence, loadHeadline, loadPosition, type CarryLoad } from "../../lib/carryLoad";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { ExplainValue } from "../character-sheet/CharacterSheetExplain";
import "./carry-load.css";

/** Four equal, labelled bands with the hunter's own pound limits under them
 * and a marker where the current load sits. */
export function LoadScale({ load }: { load: CarryLoad }) {
  const position = loadPosition(load);
  const over = load.condition.maxLb == null;
  return <div className="carry-scale" role="meter" aria-label="Carrying capacity" aria-valuemin={0} aria-valuemax={load.capacity}
    aria-valuenow={Math.min(load.capacity, load.weight)} aria-valuetext={`${load.weight} lb, ${loadHeadline(load)}`} data-over={over || undefined}>
    <div className="carry-scale-track">
      {load.bands.map((band) => <span key={band.label} data-band={band.label} data-current={band.label === load.condition.label || undefined} />)}
      <i style={{ left: `${position}%` }} aria-hidden="true" />
    </div>
    <ol className="carry-scale-labels" aria-hidden="true">
      {load.bands.map((band) => <li key={band.label} data-current={band.label === load.condition.label || undefined}>
        <b>{BAND_SHORT[band.label]}</b><em>{band.speedDelta ? `${band.speedDelta > 0 ? "+" : "−"}${Math.abs(band.speedDelta)} ft` : "no effect"}</em><small>{band.maxLb} lb</small>
      </li>)}
    </ol>
  </div>;
}

/** The Pack tab's load: what you carry, which band that is with this
 * hunter's limit, the labelled scale, and what every band does. */
export function CarryLoadPanel() {
  const { card } = useCharacterAutomation();
  const load = carryLoad(card);
  const over = load.condition.maxLb == null;
  return <section className="carry-load" aria-label="Carrying capacity" data-testid="carry-load">
    <ExplainValue className="carry-load-headline" breakdown={breakdownFor(card, "weightCondition")}>
      <span>Carrying <b>{load.weight} lb</b></span>
      <strong data-band={load.condition.label}>{loadHeadline(load)}</strong>
    </ExplainValue>
    <LoadScale load={load} />
    <p className="carry-load-room" data-over={over || undefined} data-testid="carry-load-room">{headroomSentence(load)}</p>
    {load.condition.speedDelta < 0 && <p className="carry-load-effect">{load.condition.note}</p>}
    <p className="carry-load-foot">Limits are Strength {load.str} × 2 / 5 / 10 / 15. Pack, worn armor, storage and coins (50 per lb) all count. Tap the load for every band's effect.</p>
  </section>;
}
