import { Rules } from "../../../rules/Rules";
import { useContext, useId, useState, type ReactNode, type RefObject } from "react";
import { useBookFocus } from "../../hooks/useOverlayFocus";
import { ArtworkChapter } from "@/world/artwork/ArtworkChapter";
import { ArmorChapter, PackChapter } from "./GearChapters";
import { OriginChapter, SkillChapter, TalentChapter } from "./TrainingChapters";
import { LedgerAction, SheetLink, type OpenSheet } from "./SheetNav";
import { insightProgress } from "@/lib/insight";
import { HunterInsignia, LevelSeal } from "./HunterInsignia";
import { LedgerAttacks } from "./LedgerAttacks";
import { LedgerLoad } from "./LedgerLoad";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import type { CharacterSheetPanel } from "../character-sheet/CharacterSheetHome";
import type { CharacterSheetIconName } from "../character-sheet/CharacterSheetIcons";
import { type AppSheetModel } from "./appSheetShared";
import { sheetText } from "./appSheetValues";
import { JournalLeaf } from "./JournalLeaf";
import { SessionNotesLeaf } from "./SessionNotesLeaf";
import { EmbeddedSheet } from "./embeddedSheet";
import { HunterCompass, type Chapter } from "./HunterCompass";
import { HunterAppearance } from "./HunterAppearance";
import { HunterIdentity } from "./HunterIdentity";
import { SheetSpread } from "./SheetSpread";

interface Props {
  model: AppSheetModel;
  directModel: AppSheetModel;
  covered: boolean;
  open: OpenSheet;
  backRef: RefObject<HTMLButtonElement | null>;
  onBack: () => void;
  saveMsg: string;
  insight: number;
  upgradePending: boolean;
  prompt: ReactNode;
}

function Vital({ name, title, amount, max, extra = 0, onClick }: {
  name: "health" | "madness"; title: string; amount: number; max: number; extra?: number; onClick: () => void;
}) {
  const fill = Math.max(0, Math.min(100, max ? 100 * amount / max : 0));
  return (
    <button className="ledger-vital" data-vital={name} type="button" onClick={onClick}>
      <HunterInsignia name={name} />
      <span>{title}</span>
      <b>{amount}<span> / {max}</span>{extra > 0 && <small> +{extra} temp</small>}</b>
      <i aria-hidden="true"><span style={{ width: fill + "%" }} /></i>
    </button>
  );
}

// The painted leaves present the same live character as the guided editor.
// Detail actions go through its existing equipment, levelling and save paths.
export function HunterBook({ model, directModel, open, covered, backRef, onBack, saveMsg, insight, prompt, upgradePending }: Props) {
  const { card, klass, result, whisperLimit } = useCharacterAutomation();
  const embedded = useContext(EmbeddedSheet);
  const rememberFocus = useBookFocus(covered, backRef);
  const [active, setActive] = useState<Chapter>("Hunter");
  const id = useId();
  const { availableLevel, remaining, nextThreshold, progress } = insightProgress(card.level, insight);
  const earned = availableLevel - card.level;
  const next = earned > 0 ? earned + (earned === 1 ? " level available" : " levels available")
    : nextThreshold == null ? "Maximum level reached" : remaining + " Insight to level " + (availableLevel + 1);
  const value = (key: string) => String(result.fields[key] ?? "—");
  const notes = sheetText(directModel.data, "pageNotes") || directModel.card.notes || "";
  const hpMax = Number(result.fields.hpMax) || 0;
  const tempHp = Number(model.data.hpTemp) || 0;
  const sanity = Number(result.fields.sanityMax) || 0;
  const action = (target: CharacterSheetPanel, label: string, icon: CharacterSheetIconName, accessibleName = label) => (
    <SheetLink open={open} page={target} label={label} icon={icon} accessibleName={accessibleName} />
  );
  const readout = (target: CharacterSheetPanel, label: string, amount: string) => (
    <button type="button" className="ledger-number" onClick={() => open(target)}>
      {(target === "ac" || target === "passive" || target === "speed" || target === "initiative") && <HunterInsignia name={target} />}
      <b>{amount}</b><span>{label}</span>
    </button>
  );
  const pages: Record<Chapter, ReactNode> = {
    Hunter: <SheetSpread labels={["Vitals", "Progression"]} left={<>
      <h2 className="leaf-title">Vitals</h2>
      <div className="ledger-meters">
        <Vital name="health" title="Hit points" amount={card.currentHp ?? hpMax} max={hpMax} extra={tempHp} onClick={() => open("health")} />
        <Vital name="madness" title="Madness" amount={card.madness ?? 0} max={sanity} onClick={() => open("sanity")} />
      </div>
      <div className="ledger-grid ledger-combat" role="region" aria-label="At a glance">
        {readout("ac", "Armor class", value("ac"))}
        {readout("speed", "Speed", value("speed"))}
        {readout("passive", "Passive", value("passivePerception"))}
        {readout("initiative", "Initiative", value("initiative"))}
      </div>
      <LedgerLoad />
      <div className="ledger-actions">
        <LedgerAttacks open={open} />
        {action("resources", "Resources", "resources")}
        {action("equipment", "Equipment", "armor", "Open equipment slots")}
        {action("inventory", "Inventory", "inventory")}
      </div>
    </>} right={<>
      <h2 className="leaf-title">Progression</h2>
      <button className="ledger-progress" type="button" data-ready={upgradePending || undefined} onClick={() => open("progress")}>
        <LevelSeal level={card.level} fraction={earned > 0 ? 1 : progress / 100} />
        <span className="ledger-rank">
          <span>Insight <b>{insight}</b></span>
          <span>Proficiency <b>{value("profBonus")}</b></span>
        </span>
        <span className="ledger-next">{next}</span>
        <span className="visually-hidden">Insight &amp; level</span>
      </button>
      {prompt}
      <div className="ledger-actions ledger-training">
        {action("profile", "Hunter & build", "profile")}
        {action("abilities", "Abilities", "abilities")}
        {action("classAbilities", "Class abilities", "features")}
        {(klass?.caster || whisperLimit > 0) && action("rites", "Rites & Whispers", "rites")}
        <LedgerAction icon="notes" label="Journal" onClick={() => setActive("Journal")} />
      </div>
    </>} />,
    Skills: <SkillChapter open={open} />,
    Talents: <TalentChapter open={open} />,
    Armor: <ArmorChapter open={open} />,
    Pack: <PackChapter open={open} />,
    Journal: <SheetSpread labels={["Personal journal", "Session notes"]} left={
      <JournalLeaf id={id + "-personal"} title="Personal journal" field="pageNotes" testId="appsheet-notes"
        value={notes} placeholder="Thoughts, clues and promises…" readOnly={directModel.readOnly}
        onChange={text => directModel.setFields({ pageNotes: text }, { notes: text })}
        footer={<small>{saveMsg || (directModel.readOnly ? "Read only" : "Saves automatically")}</small>} />
    } right={<SessionNotesLeaf id={id + "-session"} card={card} readOnly={directModel.readOnly} />} />,
    Rules: <Rules />,
    Origin: <OriginChapter open={open} />,
  };
  const index = Object.keys(pages).indexOf(active);
  return (
    <div className="hunter-book" onClickCapture={event => rememberFocus(event.target)} inert={covered} data-testid="character-sheet">
      {embedded ? <span className="hunter-save" role="status">{saveMsg}</span> : <div className="hunter-controls">
        <button type="button" className="hunter-back" ref={backRef} aria-label="Back" onClick={onBack}>
          ‹ Back
        </button>
        {directModel.readOnly ? <small className="hunter-view-only">View only</small> : <span role="status">{saveMsg}</span>}
        <HunterAppearance model={directModel} iconOnly />
      </div>}
      <HunterIdentity model={model} />
      <HunterCompass id={id} active={active} change={setActive} without={embedded ? "Rules" : undefined} />
      <div className="appsheet-workspace" data-chapter={active}>
        {Object.entries(pages).filter(([chapter]) => !embedded || chapter !== "Rules").map(([chapter, content]) => (
          <div className="sheet-chapter" hidden={active !== chapter} key={chapter} id={id + "-" + chapter}>{content}</div>
        ))}
        <ArtworkChapter page={index} />
      </div>
    </div>
  );
}
