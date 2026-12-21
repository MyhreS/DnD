import { useState } from "react";
import { TRANSFORMATION_EFFECT_BY_ID, TRANSFORMATION_TABLE } from "@/data/transformations";
import { useAppEditStage } from "../appsheet/appEditStageContext";
import { CharacterSheetResourceControl } from "./CharacterSheetResourceControl";
import { ExplainValue } from "./CharacterSheetExplain";
import { resourceExplanation } from "../../lib/resourceExplanations";

/** core-rulebook.txt [page 26]: reducing the level clears all active forms. */
const REDUCTION_NOTE = "Reducing this level clears all active transformations. A Short Rest removes 1 level, plus 1 more on a DC 13 Constitution (Grit) check. A Long Rest clears all levels. The first time you fall Unconscious in a rest, remove 2.";

export function CharacterSheetTransformations({ disabled }: { disabled: boolean }) {
  const stage = useAppEditStage();
  const level = stage.previewCard.transformationLevel ?? 0;
  const active = stage.previewCard.activeTransformations ?? [];
  const [rollLevel, setRollLevel] = useState<number | null>(null);
  // Multiple increases require one roll at the final level. Keep its column
  // available on this page after autosave updates the saved card.
  function changeLevel(next: number) {
    setRollLevel(next > level ? next : null);
    stage.stageTransformation(next);
  }
  return <section className="character-sheet-resource-group character-sheet-transformations">
    <h3>Transformations</h3>
    <CharacterSheetResourceControl label="Transformation level" labelNode={<ExplainValue breakdown={resourceExplanation(stage.previewCard, "transformation")}>Transformation level</ExplainValue>} value={level} max={10} note={REDUCTION_NOTE}
      disabled={disabled} onChange={changeLevel} />
    <h4>Active transformations</h4>
    {active.map((entry, index) => {
      const effect = TRANSFORMATION_EFFECT_BY_ID[entry];
      return <article key={entry + index}>
        <b>{effect?.name ?? entry}</b>
        {effect && <p>{effect.text}</p>}
      </article>;
    })}
    {!active.length && <p className="sheet-empty">No active transformations.</p>}
    {level === rollLevel && level > 0 && level <= 10 && <section className="transformation-table">
      <h4>Transformation table · Level {level}</h4>
      <p>Roll 1d20 once at your new level and tell your DM the result.</p>
      <ol>
        {TRANSFORMATION_TABLE.map((row, index) => {
          const id = row[level - 1];
          const effect = TRANSFORMATION_EFFECT_BY_ID[id];
          return <li key={index}>{effect?.name ?? id}
            {effect && effect.madnessOnGain > 0 && <small> +{effect.madnessOnGain} Madness</small>}
          </li>;
        })}
      </ol>
    </section>}
  </section>;
}
