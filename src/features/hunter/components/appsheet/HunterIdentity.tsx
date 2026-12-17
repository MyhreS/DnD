import { HunterCanvas } from "@/world/WorldLayers";
import { TurnHunter } from "@/world/TurnHunter";
import { hunterArt, hunterLook } from "@/world/hunterArt";
import { useHunterScene } from "@/world/useHunterScene";
import { portraitClass, sheetClassName } from "../../lib/papersheet";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { useAppEditStage } from "./appEditStageContext";
import type { AppSheetModel } from "./appSheetShared";
import { sheetText } from "./appSheetValues";

export function HunterIdentity({ model, compact }: { model: AppSheetModel; compact: boolean }) {
  const { card, klass, background } = useCharacterAutomation();
  const { previewCard } = useAppEditStage();
  const name = sheetText(model.data, "name") || card.name;
  // Match the chapel's standing figure until a class has been chosen.
  const displayClass = klass ?? portraitClass({ ...card, sheet: model.data });
  const figure = hunterLook(displayClass?.id, card.appearanceId)?.id ?? "warden";
  const title = displayClass?.title || sheetClassName(model.data) || "No class";
  useHunterScene(compact ? null : figure);

  return (
    <aside className={compact ? "live-identity" : "hunter-stage"} aria-label="Hunter portrait">
      {compact ? (
        <div className="live-model">
          <HunterCanvas model={figure} editing />
          <img className="hunter-portrait" src={hunterArt(figure)} alt="" />
          <TurnHunter key={figure} />
        </div>
      ) : (
        // The full-size figure and its fallback are on the painted leaf behind the controls.
        <TurnHunter key={figure} />
      )}
      <div className="appsheet-character-profile">
        <div className="hunter-crest" aria-hidden="true">
          <svg viewBox="0 0 74 20">
            <path d="M0 10h15l4-3 4 3-4 3-4-3m8 0h7l7-8 7 8h7l4-3 4 3-4 3-4-3m8 0h15M30 10l7 8 7-8" />
            <path fill="currentColor" d="M37 0l2 8 9 2-9 2-2 8-2-8-9-2 9-2z" />
          </svg>
        </div>
        <h1 className="visually-hidden">{name || "Unnamed hunter"}</h1>
        <input
          className="appsheet-character-name"
          data-f="name"
          data-testid="appsheet-name"
          aria-label="Hunter name"
          value={name}
          title={name}
          disabled={model.readOnly}
          placeholder="Unnamed hunter"
          autoComplete="off"
          onChange={(event) => model.setFields({ name: event.target.value }, { name: event.target.value })}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur();
          }}
        />
        <div className="appsheet-character-meta" aria-label="Character summary">
          <span title={title}>{title}</span>
          <span>Level {previewCard.level}</span>
          {background && <span>{background.name}</span>}
        </div>
      </div>
    </aside>
  );
}
