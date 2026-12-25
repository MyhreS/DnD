import { BACKGROUNDS } from "@/features/hunter/lib/activeSkills";
import { CreationClasses } from "./CreationArtwork";
import { SheetChoices } from "./SheetChoices";
import { TOOL_PROFICIENCIES } from "@/data/characterOptions";
import { ORIGIN_FEATS } from "@/data/feats";
import { SKILLS } from "@/features/hunter/lib/activeSkills";
import { ChoiceToggle } from "../appsheet/appSheetShared";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { CharacterSheetBackgroundAbilities, CharacterSheetSkillChoices } from "./CharacterSheetGuidedChoices";
import { CharacterSheetWeaponMasteryChoices } from "./CharacterSheetWeaponMasteryChoices";
import { CharacterSheetWhisperChoices } from "./CharacterSheetWhisperChoices";

export type UpgradeChoiceKind = "class" | "background" | "background-abilities" | "class-skills" | "skilled" | "subclass" | "expertise" | "mastery" | "whispers";

export function CharacterSheetUpgradeChoices({ kind, target }: { kind: UpgradeChoiceKind; target: number }) {
  const automation = useCharacterAutomation();
  const { card, klass, background, state } = automation;
  const classSkills = state.classSkills ?? [];
  const expertise = state.expertiseSkills ?? [];

  if (kind === "class") return <div className="character-sheet-upgrade-choice-page">
    <CreationClasses />
    {klass && <article className="character-sheet-upgrade-detail">
      <b>{klass.tagline}</b><p>{klass.blurb}</p>
      <small>d{klass.hitDie} hit die · {klass.primaryAbility} · {klass.maxSanity} sanity</small>
    </article>}
  </div>;

  if (kind === "background") {
    const originFeat = ORIGIN_FEATS.find(feat => feat.name === background?.feat);
    return <div className="character-sheet-upgrade-choice-page choice-and-rule">
      <SheetChoices label="Background" value={card.backgroundId ?? ""}
        options={BACKGROUNDS.map(entry => ({ value: entry.id, label: entry.name, detail: entry.skills.join(" · ") }))}
        onChange={automation.chooseBackground} />
      {background && <article className="character-sheet-upgrade-detail">
        <b>{background.name}</b><p>{background.text}</p>
        <dl>
          <div><dt>Abilities</dt><dd>{background.abilityScores.join(" · ").toUpperCase()}</dd></div>
          <div><dt>Skills</dt><dd>{background.skills.join(", ")}</dd></div>
          <div><dt>Feat</dt><dd>{background.feat ?? "None"}</dd></div>
        </dl>
        {originFeat && <p>{originFeat.description}</p>}
      </article>}
      {!background && <article className="character-sheet-upgrade-detail choice-hint" aria-hidden="true">
        <b>Where your hunter came from</b>
        <p>Pick a background to read its story. Each one sets two trained skills, the abilities you may raise and, for some, an origin feat.</p>
      </article>}
    </div>;
  }

  if (kind === "background-abilities") return <CharacterSheetBackgroundAbilities />;

  if (kind === "class-skills" && klass) return <CharacterSheetSkillChoices kind="class" intro={`Choose ${klass.skillChoices.count} trained skills for ${klass.title}.`} options={klass.skillChoices.options} selected={classSkills} limit={klass.skillChoices.count} onToggle={automation.toggleClassSkill} />;
  if (kind === "skilled") return <ChoiceList intro="Skilled grants any three skill or tool proficiencies." options={[...SKILLS.map((skill) => skill.name), ...TOOL_PROFICIENCIES]} selected={card.featSkills ?? []} limit={3} onToggle={automation.toggleFeatSkill} />;

  if (kind === "subclass" && klass) {
    const selected = klass.subclasses.find((entry) => entry.id === card.subclassId);
    const gainedNow = selected?.features.filter((feature) => feature.level <= target) ?? [];
    const later = selected?.features.filter((feature) => feature.level > target) ?? [];
    const options = klass.subclasses.map(entry => ({ value: entry.id, label: entry.name, detail: entry.tagline }));
    if (klass.subclassOptional) options.unshift({ value: "", label: "Keep " + klass.name, detail: "Stay on the base path." });
    return <div className="character-sheet-upgrade-choice-page choice-and-rule">
      <SheetChoices label={klass.name + " path"} options={options} value={card.subclassId ?? ""} onChange={automation.chooseSubclass} />
      {selected && <article className="character-sheet-upgrade-detail">
        <b>{selected.name}</b><p>{selected.blurb}</p>
        <div className="character-sheet-upgrade-subclass-features">
          <SubclassFeatureGroup title="You gain now" features={gainedNow} />
          <SubclassFeatureGroup title="Later path features" features={later} />
        </div>
      </article>}
      {!selected && <article className="character-sheet-upgrade-detail choice-hint" aria-hidden="true">
        <b>Choose your path</b>
        <p>Pick a path to read its story and the features it grants now and later.</p>
      </article>}
    </div>;
  }

  if (kind === "expertise") return <CharacterSheetSkillChoices kind="expertise" intro={`Choose ${automation.expertiseLimit} skill${automation.expertiseLimit === 1 ? "" : "s"} for Expertise.`} options={SKILLS.filter((skill) => card.skillProficiencies.includes(skill.name)).map((skill) => skill.name)} selected={expertise} limit={automation.expertiseLimit} onToggle={automation.toggleExpertise} />;
  if (kind === "mastery") return <CharacterSheetWeaponMasteryChoices />;
  if (kind === "whispers") return <CharacterSheetWhisperChoices intro={`Prepare ${automation.whisperLimit} Whispers.`} />;
  return <p>No choice is required on this step through level {target}.</p>;
}

function SubclassFeatureGroup({ title, features }: { title: string; features: Array<{ level: number; name: string; text: string }> }) {
  if (features.length === 0) return null;
  return <section><h4>{title}</h4>{features.map((feature) => <span key={`${feature.level}:${feature.name}`}><small>Level {feature.level}</small><b>{feature.name}</b><p>{feature.text}</p></span>)}</section>;
}

function ChoiceList({ intro, options, selected, limit, onToggle }: { intro: string; options: readonly string[]; selected: string[]; limit: number; onToggle: (value: string) => void }) {
  return <div className="character-sheet-upgrade-choice-page"><p>{intro} <b>{selected.length} / {limit}</b></p>{options.map((option) => <ChoiceToggle key={option} label={option} checked={selected.includes(option)} disabled={!selected.includes(option) && selected.length >= limit} onChange={() => onToggle(option)} />)}</div>;
}
