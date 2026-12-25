import { hunterArt } from "@/world/hunterArt";
import { portraitLook } from "../../lib/papersheet";
import { SheetChoices } from "./SheetChoices";
import { HunterAppearance } from "../appsheet/HunterAppearance";
import { BACKGROUNDS } from "@/features/hunter/lib/activeSkills";
import { TOOL_DETAILS, TOOL_PROFICIENCIES } from "@/data/characterOptions";
import { CLASSES } from "@/features/hunter/lib/activeSkills";
import { FEATS } from "@/data/feats";
import { featsOf } from "@/lib/character";
import type { AppSheetModel } from "../appsheet/appSheetShared";
import { AppPanel } from "../appsheet/appSheetShared";
import { sheetText } from "../appsheet/appSheetValues";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { CharacterSheetDeleteHunter } from "./CharacterSheetDeleteHunter";
export function CharacterSheetHunter({ model, directModel }: { model: AppSheetModel; directModel: AppSheetModel }) {
  const automation = useCharacterAutomation();
  const { card, klass, result } = automation;
  const name = sheetText(model.data, "name") || card.name;
  const setupComplete = automation.state.setupComplete === true;
  const feats = featsOf(card);
  const tools = String(result.fields.tools || "").split(",").map((tool) => tool.trim().replace(/\s+\(unique item\)$/i, "")).filter(Boolean);

  const look = portraitLook(card);
  const path = klass?.subclasses.find(entry => entry.id === card.subclassId);
  return <div className="character-sheet-hunter-build">
    <div className="hunter-biography">
      <div className="character-sheet-hunter-name">
        {look && <span className="hunter-profile-portrait" aria-hidden="true" data-look={look.id}
          style={{ backgroundImage: "url(" + hunterArt(look.id) + ")" }} />}
        <div>
          {model.readOnly ? <h3>{name || "Unnamed hunter"}</h3> : <label>
            <span>Hunter name</span>
            <input value={name} placeholder="Unnamed hunter"
              onChange={event => model.setFields({ name: event.target.value }, { name: event.target.value })} />
          </label>}
          <HunterAppearance model={directModel} />
        </div>
      </div>
      <div className="character-sheet-hunter-build-grid">
        <div className="character-sheet-hunter-build-value"><span>Player</span><strong>{card.ownerName || "Unknown player"}</strong></div>
        <div className="character-sheet-hunter-build-value"><span>Size</span><strong>Medium</strong></div>
        {setupComplete || model.readOnly ? <>
          <div className="character-sheet-hunter-build-value"><span>Class</span><strong>{klass?.title ?? "Unbound hunter"}</strong></div>
          <div className="character-sheet-hunter-build-value"><span>Background</span><strong>{(automation.background?.name ?? card.background) || "No background"}</strong></div>
        </> : <>
          <SheetChoices label="Class" options={CLASSES.map(entry => ({ value: entry.id, label: entry.title }))}
            value={card.classId} onChange={automation.chooseClass} />
          <SheetChoices label="Background" options={BACKGROUNDS.map(entry => ({ value: entry.id, label: entry.name }))}
            value={card.backgroundId ?? ""} onChange={automation.chooseBackground} />
        </>}
        <div className="character-sheet-hunter-build-value"><span>Subclass</span>
          <strong>{path?.name ?? (card.level < 3 ? "Available at level 3" : klass?.subclassOptional ? "Base path" : "Choose during upgrade")}</strong>
        </div>
      </div>
    </div>
    <div className="character-sheet-hunter-feats-tools">
      <AppPanel title="Feats">
        <div className="character-sheet-reference-list">{feats.map((featName) => {
          const feat = FEATS.find((entry) => entry.name === featName);
          return <article key={featName}><h4>{featName}</h4>{feat && <small>{feat.category} feat{feat.prerequisite ? ` · ${feat.prerequisite}` : ""}</small>}<p>{feat?.description ?? "This feat is recorded on the hunter, but its full rules description is not available in the game catalog."}</p></article>;
        })}</div>
        {!feats.length && <p className="appsheet-empty-copy">No feat is currently granted.</p>}
      </AppPanel>
      <AppPanel title="Tools">
        <div className="character-sheet-reference-list">{tools.map((toolName) => {
          const canonicalName = TOOL_PROFICIENCIES.find((entry) => entry.toLowerCase().replaceAll("'", "") === toolName.toLowerCase().replaceAll("'", ""));
          const detail = canonicalName ? TOOL_DETAILS[canonicalName] : null;
          return <article key={toolName}><h4>{canonicalName ?? toolName}</h4>{detail && <small>Uses {detail.ability}</small>}<p>{detail?.description ?? "Add your Proficiency Bonus to an ability check that uses this tool."}</p></article>;
        })}</div>
        {!tools.length && <p className="appsheet-empty-copy">No tool proficiency is currently granted.</p>}
      </AppPanel>
    </div>
    {!model.readOnly && <CharacterSheetDeleteHunter />}
  </div>;
}
