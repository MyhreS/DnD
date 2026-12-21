import { WEAPON_FACTS, WEAPON_MASTERY_DESCRIPTIONS } from "@/data/weapons";
import { masteryBadge, masterySummary } from "../../lib/weaponMastery";
import { weaponTraining } from "../../lib/weaponTraining";
import { weaponTrainingList } from "../../lib/weaponTrainingList";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";

function MasteryMark({ id, name, chosen }: { id: string; name: string; chosen: string[] }) {
  const property = WEAPON_FACTS[id]?.mastery;
  if (!property || property === "—") return null;
  const mastered = chosen.includes(name);
  return <span className="weapon-mark" data-mastery data-proficient={mastered || undefined} title={`${property}: ${WEAPON_MASTERY_DESCRIPTIONS[property] ?? ""}`}>
    {masteryBadge(mastered, property)}</span>;
}

function Mark({ proficient }: { proficient: boolean }) {
  return <span className="weapon-mark" data-proficient={proficient || undefined}>{proficient ? "Proficient ✓" : "Not proficient"}</span>;
}

/** Every weapon in the game, grouped by category, marked for this hunter. */
export function WeaponTrainingPage() {
  const { card } = useCharacterAutomation();
  const training = weaponTraining(card);
  const mastery = masterySummary(card);
  return <div className="weapon-training-page" data-testid="weapon-training-page">
    <p className="weapon-training-summary">Proficient with <b>{training.summary}</b>
      {training.sources.length > 1 && <small> · {training.sources.map((source) => source.source).join(" + ")}</small>}
    </p>
    <p className="weapon-training-summary">Weapon Mastery: <b>{mastery.text}</b>{mastery.open > 0 && <small> · {mastery.open} choice{mastery.open > 1 ? "s" : ""} left</small>}</p>
    <p className="attacks-hint">Proficient weapons add your Proficiency Bonus to hit. You can still use any other weapon, just without that bonus. ◆ marks a weapon you carry.</p>
    {weaponTrainingList(card).map((group) => <section key={group.kind} aria-label={group.kind} className="weapon-training-group">
      <h3>{group.kind}{group.shared && <Mark proficient={group.shared.proficient} />}</h3>
      {group.shared && <p className="weapon-training-why">{group.shared.proficient ? "From" : "Why not"}: {group.shared.why}</p>}
      <ul>
        {group.rows.map((row) => <li key={row.id} data-proficient={row.proficient || undefined} data-carried={row.carried || undefined}>
          <span><b>{row.carried && <i aria-label="carried">◆ </i>}{row.name}</b>{!group.shared && <small>{row.why}</small>}</span>
          <span className="weapon-marks">
            <MasteryMark id={row.id} name={row.name} chosen={mastery.allowance.chosen} />
            {!group.shared && <Mark proficient={row.proficient} />}
            {group.shared && <span className="weapon-tick" aria-label={row.proficient ? "Proficient" : "Not proficient"}>{row.proficient ? "✓" : "✗"}</span>}
          </span>
        </li>)}
      </ul>
    </section>)}
  </div>;
}
