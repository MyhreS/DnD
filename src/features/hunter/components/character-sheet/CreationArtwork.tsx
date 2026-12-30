import { CLASSES } from "@/data/classes";
import { hunterArt, hunterLook } from "@/world/hunterArt";
import { TurnHunter } from "@/world/TurnHunter";
import { useHunterScene } from "@/world/useHunterScene";
import { portraitLook } from "../../lib/papersheet";
import type { AppSheetModel } from "../appsheet/appSheetShared";
import { HunterAppearance } from "../appsheet/HunterAppearance";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";

export function CreationArtwork({ model }: { model: AppSheetModel }) {
  const { card, klass } = useCharacterAutomation();
  const look = portraitLook(card);
  const figure = look?.id ?? "stalker-watch";
  useHunterScene(figure, card.id);
  return (
    <aside className="creation-stage" aria-label="Hunter portrait">
      <TurnHunter key={figure} />
      <div className="creation-caption">
        {card.name.trim() && <strong dir="auto">{card.name.trim()}</strong>}
        {klass && <small>{klass.title} · Level {card.level}</small>}
        <HunterAppearance model={model} />
      </div>
    </aside>
  );
}

export function CreationName({ model, next }: { model: AppSheetModel; next: () => void }) {
  const { card } = model;
  return (
    <div className="character-sheet-upgrade-choice-page character-sheet-creation-name">
      <label className="character-sheet-upgrade-select">
        <span>Hunter name</span>
        <input value={card.name} autoComplete="off" placeholder="Enter a name" enterKeyHint="next"
          onChange={event => model.setFields({ name: event.target.value }, { name: event.target.value })}
          onKeyDown={event => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing && card.name.trim()) next();
          }} />
      </label>
      <p>Your party will see this name on your sheet and at the table.</p>
      <div className="creation-ornament" aria-hidden="true">
        <svg viewBox="0 0 100 20">
          <path d="M0 10h24l7-5 7 5-7 5-7-5m14 0h24l7-5 7 5-7 5-7-5m14 0h24" />
          <path d="m50 1 4 9-4 9-4-9Z" fill="currentColor" />
        </svg>
      </div>
      <ol className="creation-outline" aria-label="Coming up">
        <li>Class &amp; background</li>
        <li>Abilities &amp; training</li>
        <li>Equipment &amp; review</li>
      </ol>
    </div>
  );
}

/** Compare the classes independently of the chosen portrait. */
export function CreationClasses() {
  const { chooseClass, card } = useCharacterAutomation();
  const selected = portraitLook(card);
  return (
    <div className="creation-classes" role="group" aria-label="Compare classes">
      {CLASSES.map(klass => (
        <button type="button" key={klass.id} aria-pressed={card.classId === klass.id}
          aria-label={klass.title} onClick={() => { if (card.classId !== klass.id) chooseClass(klass.id); }}>
          <img src={hunterArt(card.classId === klass.id && selected?.classId === klass.id
            ? selected.id : hunterLook(klass.id)?.id)} alt="" draggable={false} />
          <b>{klass.name}</b>
          <small>{klass.primaryAbility}</small>
        </button>
      ))}
    </div>
  );
}
