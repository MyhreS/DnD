import { useContext, useId, useState, type ReactNode, type RefObject } from "react";
import { ArtworkChapter } from "@/world/artwork/ArtworkChapter";
import { ABILITIES } from "@/data/abilities";
import { SHEET_SKILL_FIELD, SKILLS } from "@/data/skills";
import { CreatureSprite } from "@/data/CreatureSprite";
import { classCreatureId } from "@/data/creatures";
import { insightProgress } from "@/lib/insight";
import { HunterInsignia, LevelSeal } from "./HunterInsignia";
import { armorFor } from "@/lib/customItems";
import { featsOf, wornArmorWeight } from "@/lib/character";
import { resolveUnassignedInventory, wornEquipment } from "../../lib/inventoryPlacement";
import { ClassArt } from "../ClassArt";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import type { CharacterSheetPanel } from "../character-sheet/CharacterSheetHome";
import { CharacterSheetIcon, type CharacterSheetIconName } from "../character-sheet/CharacterSheetIcons";
import { type AppSheetModel } from "./appSheetShared";
import { sheetText } from "./appSheetValues";
import { CompactSheet } from "./compactSheet";
import { HunterCompass, type Chapter } from "./HunterCompass";
import { HunterAppearance } from "./HunterAppearance";
import { HunterIdentity } from "./HunterIdentity";
import { SheetSpread } from "./SheetSpread";

interface Props {
  model: AppSheetModel;
  directModel: AppSheetModel;
  panel: CharacterSheetPanel | null;
  open: (panel: CharacterSheetPanel) => void;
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
export function HunterBook({ model, directModel, open, panel, backRef, onBack, saveMsg, insight, prompt, upgradePending }: Props) {
  const { card, klass, background, result, whisperLimit } = useCharacterAutomation();
  const compact = useContext(CompactSheet);
  const [active, setActive] = useState<Chapter>("Hunter");
  const id = useId();
  const { availableLevel, remaining, nextThreshold, progress } = insightProgress(card.level, insight);
  const earned = availableLevel - card.level;
  const next = earned > 0 ? earned + (earned === 1 ? " level available" : " levels available")
    : nextThreshold == null ? "Maximum level reached" : remaining + " Insight to level " + (availableLevel + 1);
  const value = (key: string) => String(result.fields[key] ?? "—");
  const equipment = wornEquipment(card);
  const items = resolveUnassignedInventory(card).filter((line) => line.item.category !== "Armor");
  const notes = sheetText(directModel.data, "pageNotes") || directModel.card.notes || "";
  const hpMax = Number(result.fields.hpMax) || 0;
  const tempHp = Number(model.data.hpTemp) || 0;
  const sanity = Number(result.fields.sanityMax) || 0;
  const features = [...(klass?.features ?? []), ...(klass?.subclasses.find((entry) => entry.id === card.subclassId)?.features ?? [])]
    .filter((entry) => entry.level <= card.level).sort((a, b) => a.level - b.level);
  const armor = [card.mainArmorId, ...(card.addonArmorIds ?? [])].flatMap((item) => item ? armorFor(card, item) ?? [] : []);
  const action = (target: CharacterSheetPanel, label: string, icon: CharacterSheetIconName, accessibleName = label) => (
    <button type="button" className="ledger-action" aria-label={accessibleName} onClick={() => open(target)}>
      <CharacterSheetIcon name={icon} /><span>{label}</span>
      <svg className="ledger-arrow" viewBox="0 0 28 14" fill="none" stroke="currentColor" aria-hidden="true">
        <path d="M2 7h23m-7-6 7 6-7 6M14 4l3 3-3 3" />
      </svg>
    </button>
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
      <div className="ledger-actions">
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
        {action("notes", "Notes", "notes")}
      </div>
    </>} />,
    Skills: <SheetSpread labels={["Abilities", "Skills"]} left={<>
      <h2 className="leaf-title">Ability scores</h2>
      <div className="leaf-list ledger-list">
        {ABILITIES.map(({ key, name }) => <button key={key} type="button" onClick={() => open("abilities")}>
          <span>{name}<small>Save {value(key + "Save")}</small></span>
          <strong>{value(key + "Score")} · {value(key + "Mod")}</strong>
        </button>)}
      </div>
      {action("abilities", "Ability details", "abilities")}
    </>} right={<>
      <h2 className="leaf-title">Skills</h2>
      <div className="leaf-list ledger-list">
        {SKILLS.map(({ name }) => {
          const field = SHEET_SKILL_FIELD[name];
          return <button key={name} type="button" onClick={() => open("skills")}>
            <span>{result.fields[field + "P"] ? "◆ " : ""}{name}</span>
            <strong>{value(field)}</strong>
          </button>;
        })}
      </div>
      {action("skills", "Skill details", "skills")}
    </>} />,
    Talents: <SheetSpread labels={["Class abilities", "Feats"]} left={<>
      <h2 className="leaf-title">{klass?.title || "Class abilities"}</h2>
      <div className="leaf-list ledger-list">
        {features.map((feature) => <article key={feature.name + feature.level}>
          <h3>{feature.name}</h3><p>{feature.text}</p>
        </article>)}
        {!features.length && <p>{klass?.signature || "Choose a class to unlock abilities."}</p>}
      </div>
      {action("classAbilities", "Class abilities", "features")}
    </>} right={<>
      <h2 className="leaf-title">Feats & training</h2>
      <div className="leaf-list ledger-list">
        {featsOf(card).map((feat) => <p key={feat}>{feat}</p>)}
        {klass && <><h3>Weapons</h3><p>{klass.weaponProficiencies}</p><h3>Armor</h3><p>{klass.armorTraining.join(", ") || "None"}</p></>}
      </div>
      {action("profile", "Training & feats", "profile")}
      {(klass?.caster || whisperLimit > 0) && action("rites", "Rites & Whispers", "rites")}
      {action("progress", "Insight & level", "skills")}
    </>} />,
    Armor: <SheetSpread labels={["Armor", "Equipment"]} left={<>
      <h2 className="leaf-title">Armor</h2>
      <div className="ledger-grid">{readout("ac", "Armor class", value("ac"))}{readout("equipment", "Worn", wornArmorWeight(card) + " lb")}</div>
      <div className="leaf-list ledger-list">
        {armor.map((item) => <article key={item.id}><h3>{item.name}</h3><p>{item.ac} · {item.weightLb} lb</p></article>)}
        {!armor.length && <p>No armor equipped.</p>}
      </div>
      {action("equipment", directModel.readOnly ? "View armor" : "Manage armor", "armor")}
    </>} right={<>
      <h2 className="leaf-title">Equipment</h2>
      <div className="leaf-list ledger-list">
        {equipment.map(({ item, label }, index) => <article key={index}><h3>{label}</h3><p>{item.name}</p></article>)}
        {!equipment.length && <p>No gear assigned to carrying slots.</p>}
      </div>
      {action("equipment", "Equipment", "armor", "Open equipment slots")}
    </>} />,
    Pack: <SheetSpread labels={["Inventory", "Load"]} left={<>
      <h2 className="leaf-title">Pack</h2>
      <div className="leaf-list ledger-list">
        {items.map(({ item, qty, purity }, index) => <button key={index} type="button" onClick={() => open("inventory")}>
          <span>{item.name}{purity && " · " + purity}</span><strong>× {qty}</strong>
        </button>)}
        {!items.length && <p>Your pack is empty.</p>}
      </div>
      {action("inventory", directModel.readOnly ? "View inventory" : "Manage inventory", "inventory")}
    </>} right={<>
      <h2 className="leaf-title">Load & coin</h2>
      <div className="ledger-grid">{readout("inventory", "Gold", String(card.coins ?? 0))}{readout("equipment", "Weight", value("weight"))}</div>
      <p>{value("weightCondition")}</p>
      {action("equipment", "Carrying gear", "armor")}
    </>} />,
    Journal: <SheetSpread labels={["Personal journal", "Session notes"]} left={<>
      <label className="leaf-title" htmlFor={id + "-personal"}>Personal journal</label>
      <textarea data-f="pageNotes" data-testid="appsheet-notes" className="ledger-notes" id={id + "-personal"} placeholder="Thoughts, clues and promises…"
        disabled={directModel.readOnly} value={notes} onChange={(event) => {
          const text = event.currentTarget.value;
          directModel.setFields({ pageNotes: text }, { notes: text });
        }} />
      <small>{saveMsg || (directModel.readOnly ? "Read only" : "Saves automatically")}</small>
    </>} right={<>
      <h2 className="leaf-title">Session notes</h2>
      <p>Review the table’s shared records alongside your personal journal.</p>
      {action("notes", "Open notes", "notes")}
    </>} />,
    Origin: <SheetSpread labels={["Class", "Background"]} left={<>
      <h2 className="leaf-title">{klass?.title || "Hunter"}</h2>
      <div className="leaf-list ledger-list">
        <ClassArt classId={card.classId} alt="" height={128} />
        <p>{klass?.signature || "No class chosen."}</p>
        {klass && <p>Hit die {klass.hitDie} · Sanity die {klass.sanityDie}</p>}
      </div>
      {action("profile", "Hunter & build", "profile")}
    </>} right={<>
      <h2 className="leaf-title">{background?.name || "Background"}</h2>
      <div className="leaf-list ledger-list">
        <CreatureSprite id={classCreatureId(card.classId)} size={76} />
        <p>{background?.text || card.background || "No background chosen."}</p>
        {background?.feat && <p>Origin feat · {background.feat}</p>}
      </div>
      {action("profile", "Origin & training", "profile")}
    </>} />,
  };
  const index = Object.keys(pages).indexOf(active);
  return (
    <div className="hunter-book" inert={!!panel} data-testid="character-sheet">
      {compact ? <span className="hunter-save" role="status">{saveMsg}</span> : <div className="hunter-controls">
        <button type="button" ref={backRef} aria-label="Back" onClick={onBack}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-8-8 8 8 8" /></svg>
        </button>
        {directModel.readOnly ? <small className="hunter-view-only">View only</small> : <span role="status">{saveMsg}</span>}
        <HunterAppearance model={directModel} iconOnly />
      </div>}
      <HunterIdentity model={model} compact={compact} />
      <HunterCompass id={id} active={active} change={setActive} />
      <div className="appsheet-workspace" data-chapter={active}>
        {Object.entries(pages).map(([chapter, content]) => (
          <div className="sheet-chapter" hidden={active !== chapter} key={chapter} id={id + "-" + chapter}>{content}</div>
        ))}
        <ArtworkChapter page={index} />
      </div>
    </div>
  );
}
