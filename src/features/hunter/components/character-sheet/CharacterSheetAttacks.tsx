import { attackAction } from "../../lib/attackAction";
import { classDice } from "../../lib/classDice";
import { weaponAttacks } from "../../lib/hunterAttacks";
import { riteAttacks } from "../../lib/riteAttacks";
import { weaponTraining } from "../../lib/weaponTraining";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { useAttackUndo } from "../../hooks/useAttackUndo";
import { AttackCard } from "./AttackCard";
import { AttackUndoBar } from "./AttackUndoBar";
import { AttacksMasteryLine } from "./AttacksMasteryLine";
import { ThrownWeapons } from "./ThrownWeapons";
import { ClassDieCard } from "./ClassDieCard";
import { ExplainValue } from "./CharacterSheetExplain";
import { useCharacterSheetPageNavigation } from "./characterSheetPageNavigation";
import { WeaponTrainingPage } from "./WeaponTrainingPage";
import "./attacks.css";

/** Attacks: a roll guide for every weapon, Rite and class die, each number
 * calculated from the hunter and tappable for its breakdown. */
export function CharacterSheetAttacks({ entry }: { entry?: string }) {
  const { card } = useCharacterAutomation();
  const navigation = useCharacterSheetPageNavigation();
  const weapons = weaponAttacks(card);
  const rites = riteAttacks(card);
  const dice = classDice(card);
  const action = attackAction(card);
  const undo = useAttackUndo();
  return <div className="attacks-page" data-testid="attacks-page">
    <button type="button" className="attacks-training" data-testid="attacks-training" onClick={() => navigation.pushPage({ id: "weapon-training", title: "Weapon proficiency", content: <WeaponTrainingPage /> })}>
      <small>Weapon proficiency</small>
      <span>Proficient with <b>{weaponTraining(card).summary}</b></span>
      <em>See every weapon ›</em>
    </button>
    <AttacksMasteryLine />
    <p className="attacks-hint">Roll the dice shown. Tap any number to see how it is calculated.</p>
    {action.attacks > 1 && <p className="attacks-action" data-testid="attacks-action"><b>{action.attacks} attacks</b> each time you take the Attack action <small>({action.source})</small></p>}
    <section aria-labelledby="attacks-weapons">
      <h3 id="attacks-weapons">Weapons</h3>
      <div className="attacks-list">
        {weapons.map((attack) => <AttackCard key={attack.id} attack={attack} focused={attack.id === entry} offerUndo={undo.offer} />)}
      </div>
    </section>
    <ThrownWeapons offerUndo={undo.offer} />
    {rites.length > 0 && <section aria-labelledby="attacks-rites">
      <h3 id="attacks-rites">Rites &amp; Whispers</h3>
      <div className="attacks-list">
        {rites.map((rite) => <article key={rite.id} className="attack-card is-rite">
          <header><span><b>{rite.name}</b><small>{[rite.kind, rite.range, rite.madness && `You suffer ${rite.madness} Madness`].filter(Boolean).join(" · ")}</small></span></header>
          <div className="attack-rolls">
            {rite.attack && <ExplainValue className="attack-roll" breakdown={rite.attack.breakdown}><small>Rite attack</small><strong>{rite.attack.text}</strong></ExplainValue>}
            {rite.save && <ExplainValue className="attack-roll" breakdown={rite.save.breakdown}><small>Target saves</small><strong>{rite.save.text}</strong><em>{rite.save.ability} save</em></ExplainValue>}
            {rite.damage.text && <ExplainValue className="attack-roll" breakdown={rite.damage.breakdown}><small>Damage</small><strong>{rite.damage.text}</strong>{rite.damageType && <em>{rite.damageType}</em>}</ExplainValue>}
          </div>
        </article>)}
      </div>
    </section>}

    {dice.length > 0 && <section aria-labelledby="attacks-class">
      <h3 id="attacks-class">Class actions</h3>
      <ul className="attacks-dice">
        {dice.map((die) => <ClassDieCard key={die.key} die={die} />)}
      </ul>
    </section>}
    {undo.undo && <AttackUndoBar undo={undo.undo} onDone={undo.dismiss} />}
  </div>;
}
