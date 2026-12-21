import { weaponTraining } from "../../lib/weaponTraining";
import { weaponTrainingList } from "../../lib/weaponTrainingList";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";

function Mark({ proficient }: { proficient: boolean }) {
  return <span className="weapon-mark" data-proficient={proficient || undefined}>{proficient ? "Proficient ✓" : "Not proficient"}</span>;
}

/** Every weapon in the game, grouped by category, marked for this hunter. */
export function WeaponTrainingPage() {
  const { card } = useCharacterAutomation();
  const training = weaponTraining(card);
  return <div className="weapon-training-page" data-testid="weapon-training-page">
    <p className="weapon-training-summary">Proficient with <b>{training.summary}</b>
      {training.sources.length > 1 && <small> · {training.sources.map((source) => source.source).join(" + ")}</small>}
    </p>
    <p className="attacks-hint">Proficient weapons add your Proficiency Bonus to hit. You can still use any other weapon, just without that bonus. ◆ marks a weapon you carry.</p>
    {weaponTrainingList(card).map((group) => <section key={group.kind} aria-label={group.kind} className="weapon-training-group">
      <h3>{group.kind}{group.shared && <Mark proficient={group.shared.proficient} />}</h3>
      {group.shared && <p className="weapon-training-why">{group.shared.proficient ? "From" : "Why not"}: {group.shared.why}</p>}
      <ul>
        {group.rows.map((row) => <li key={row.id} data-proficient={row.proficient || undefined} data-carried={row.carried || undefined}>
          <span><b>{row.carried && <i aria-label="carried">◆ </i>}{row.name}</b>{!group.shared && <small>{row.why}</small>}</span>
          {!group.shared && <Mark proficient={row.proficient} />}
          {group.shared && <span className="weapon-tick" aria-label={row.proficient ? "Proficient" : "Not proficient"}>{row.proficient ? "✓" : "✗"}</span>}
        </li>)}
      </ul>
    </section>)}
  </div>;
}
