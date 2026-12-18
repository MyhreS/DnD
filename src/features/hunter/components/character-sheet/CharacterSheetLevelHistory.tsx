import { levelHistory } from "../../lib/levelHistory";
import { useAppEditStage } from "../appsheet/appEditStageContext";
import { SheetReader } from "./SheetReader";

export function CharacterSheetLevelHistory() {
  const { savedCard } = useAppEditStage();
  return <SheetReader label="Level history" entries={levelHistory(savedCard).map(entry => {
    const title = "Level " + entry.level;
    const profChange = entry.proficiencyBefore != null && entry.proficiencyBefore !== entry.proficiencyAfter;
    const threshold = entry.level === 1 ? "Starting level" : "Reached at " + entry.insight + " Insight";
    return {
      id: String(entry.level),
      title,
      summary: "+" + entry.hpGained + " HP" + (profChange ? " · Proficiency +" + entry.proficiencyAfter : ""),
      detail: <>
        <header><small>{threshold}</small><h3>{title}</h3></header>
        <dl>
          <div><dt>Max HP</dt><dd>{entry.level > 1 && entry.hpAfter - entry.hpGained + " → "}{entry.hpAfter} (+{entry.hpGained})</dd></div>
          <div><dt>Proficiency</dt><dd>{profChange && "+" + entry.proficiencyBefore + " → "}+{entry.proficiencyAfter}</dd></div>
        </dl>
        {entry.choices.length > 0 && <section>
          <h4>Your choices</h4>
          <ul>{entry.choices.map(choice => <li key={choice}>{choice}</li>)}</ul>
        </section>}
        {entry.features.length > 0 && <section>
          <h4>Features gained</h4>
          {entry.features.map(feature => <div key={feature.name}><b>{feature.name}</b>{feature.text && <p>{feature.text}</p>}</div>)}
        </section>}
      </>,
    };
  })} />;
}
