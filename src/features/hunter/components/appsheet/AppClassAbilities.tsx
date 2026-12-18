import { abilityChoice, classAbilitiesThroughLevel } from "../../lib/classAbilityChoices";
import { ClassArt } from "../ClassArt";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { SheetReader } from "../character-sheet/SheetReader";
import { PendingNotice } from "./appSheetShared";

export function AppClassAbilities({ entry }: { entry?: string }) {
  const { card, klass, state } = useCharacterAutomation();
  if (!klass) return <PendingNotice><b>Choose a class in Hunter</b><p>Your class abilities will appear here.</p></PendingNotice>;
  const subclass = klass.subclasses.find(path => path.id === card.subclassId);
  const abilities = classAbilitiesThroughLevel(klass, card.subclassId, card.level);
  return <div className="class-abilities" data-testid="appsheet-class-abilities">
    <SheetReader label="Class abilities" initial={entry} entries={abilities.map((ability, index) => {
      const choice = abilityChoice(ability, state, subclass);
      const isPath = / subclass$/i.test(ability.name);
      const title = isPath ? subclass?.name || "Path" : ability.name;
      const missing = isPath ? !subclass : choice?.missing;
      const source = "Level " + ability.level + " · " + (ability.source || klass.name);
      return {
        id: String(index),
        title,
        summary: missing ? source + " · Choice pending" : source,
        detail: <>
          <ClassArt classId={klass.id} alt="" height={148} />
          <header><small>{source}</small><h3>{title}</h3></header>
          {missing ? <strong>Not chosen yet</strong>
            : choice && !isPath && <strong>{choice.picks.join(", ")}</strong>}
          {isPath && subclass ? <><em>{subclass.tagline}</em><p>{subclass.blurb}</p></> : <p>{ability.text}</p>}
        </>,
      };
    })} />
  </div>;
}
