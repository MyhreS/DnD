import { HunterInsignia } from "../appsheet/HunterInsignia";
import { abilityModifier, formatModifier } from "@/data/abilities";
import { armorClassFor, featsOf, proficiencyBonus } from "@/lib/character";
import { carryCondition, totalCarriedWeight } from "@/lib/inventory";
import { skillProficiencyState } from "../../lib/characterAutomation";
import type { AppSheetModel } from "../appsheet/appSheetShared";
import { sheetText } from "../appsheet/appSheetValues";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { CharacterSheetResourceControl } from "./CharacterSheetResourceControl";

export type CharacterSheetDerivedStatKind = "ac" | "speed" | "passive" | "initiative";

const CONFIG = {
  ac: { field: "acModifier", result: "ac", label: "Armor Class", suffix: "", note: "A situational, magical, or house-rule adjustment to your calculated AC." },
  speed: { field: "speedModifier", result: "speed", label: "Speed", suffix: " ft", note: "A permanent speed adjustment from an effect not already in your class rules." },
  passive: { field: "passivePerceptionModifier", result: "passivePerception", label: "Passive Perception", suffix: "", note: "An adjustment from an effect not already included in Wisdom or proficiency." },
  initiative: { field: "initiativeModifier", result: "initiative", label: "Initiative", suffix: "", note: "An adjustment from an effect not already included in Dexterity or features." },
} as const;

function numberOf(value: unknown): number {
  const parsed = Number.parseInt(String(value), 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function CharacterSheetDerivedStat({ model, kind }: { model: AppSheetModel; kind: CharacterSheetDerivedStatKind }) {
  const { card, klass, result } = useCharacterAutomation();
  const config = CONFIG[kind];
  const modifier = numberOf(sheetText(model.data, config.field));
  const total = numberOf(result.fields[config.result]);
  const feats = featsOf(card);
  const hasAlert = feats.includes("Alert");
  const armor = armorClassFor(card);
  const prof = proficiencyBonus(card.level);
  const { expertise, allSkills, experience } = skillProficiencyState(card);
  const perception = expertise.has("Perception") ? ["Perception Expertise", 2 * prof]
    : allSkills.has("Perception") ? ["Perception proficiency", prof]
    : experience ? ["Experience (half proficiency)", experience] : ["Perception proficiency", 0];
  const condition = carryCondition(card.abilities.str, totalCarriedWeight(card));
  const roving = klass?.id === "scout" && card.level >= 6 && armor.category !== "Heavy Armor" ? 10 : 0;
  // core-rulebook.txt [page 40]: heavy armor states a Strength requirement with
  // no penalty attached, so this is advisory only — nothing is blocked.
  const strAdvisory = (armor.baseArmorAc >= 17 && card.abilities.str < 15) || (armor.baseArmorAc >= 16 && card.abilities.str < 13)
    ? `This armor lists a Strength requirement of ${armor.baseArmorAc >= 17 ? 15 : 13}; this hunter has ${card.abilities.str}. The rules attach no penalty — your Armor Class is unchanged.`
    : "";
  const rows = kind === "ac"
    ? [["Main armor", armor.baseAc], ["Add-on armor", armor.addonBonus], ["Studded upgrades", armor.studBonus], [armor.dexRule, armor.dexApplied], ["Custom modifier", modifier]]
    : kind === "speed"
      ? [
        [`${klass?.title ?? "Class"} base speed`, (klass?.speedFt ?? total) as number],
        ...(roving ? [["Roving", roving] as [string, number]] : []),
        ...(feats.includes("Speedy") ? [["Speedy", 10] as [string, number]] : []),
        ...(feats.includes("Boon of Speed") ? [["Boon of Speed", 30] as [string, number]] : []),
        [condition.label, condition.speedDelta],
        ["Custom modifier", modifier],
      ]
      : kind === "passive"
        ? [["Starting value", 10], ["Wisdom modifier", abilityModifier(card.abilities.wis)], perception, ["Custom modifier", modifier]]
        : [["Dexterity modifier", abilityModifier(card.abilities.dex)], ["Alert proficiency bonus", hasAlert ? prof : 0], ["Custom modifier", modifier]];

  return <div className="character-sheet-derived-stat-page">
    <section className="character-sheet-derived-total"><HunterInsignia name={kind} /><small>Current {config.label}</small><strong>{kind === "initiative" ? formatModifier(total) : `${total}${config.suffix}`}</strong><p>{result.reasons[config.result]}</p></section>
    <section className="character-sheet-derived-breakdown"><h3>How it is calculated</h3>{rows.map(([label, value]) => <div key={label}><span>{label}</span><strong>{typeof value === "number" && value > 0 ? `+${value}` : value}{kind === "speed" ? " ft" : ""}</strong></div>)}{kind === "ac" && strAdvisory && <p>{strAdvisory}</p>}</section>
    <section className="character-sheet-derived-modifier">{!model.readOnly && <h3>Add a modifier</h3>}<CharacterSheetResourceControl label={`${config.label} modifier`} value={modifier} min={-50} max={50} note={config.note} disabled={model.readOnly} onChange={(value) => model.setField(config.field, String(value))} /></section>
  </div>;
}
