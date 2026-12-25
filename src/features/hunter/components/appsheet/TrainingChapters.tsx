import { CreatureSprite } from "@/data/CreatureSprite";
import { classCreatureId } from "@/data/creatures";
import { ABILITIES } from "@/data/abilities";
import { FEATS } from "@/data/feats";
import { SHEET_SKILL_FIELD, SKILLS } from "@/features/hunter/lib/activeSkills";
import { featsOf, weaponProficienciesOf } from "@/lib/character";
import { skillProficiencyState } from "../../lib/characterAutomation";
import { classAbilitiesThroughLevel, abilityChoice } from "../../lib/classAbilityChoices";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { ClassArt } from "../ClassArt";
import { AbilityMark } from "./AbilityMark";
import { SheetLink, type OpenSheet } from "./SheetNav";
import { SheetSpread } from "./SheetSpread";

export function SkillChapter({ open }: { open: OpenSheet }) {
  const { result: { fields }, card } = useCharacterAutomation();
  const { expertise } = skillProficiencyState(card);
  return <SheetSpread labels={["Abilities", "Skills"]} left={<>
    <h2 className="leaf-title">Ability scores</h2>
    <div className="leaf-list ledger-stats">
      <div className="stat-key"><span>Ability</span><span>Score</span><span>Mod</span><span>Save</span></div>
      {ABILITIES.map(({ key, name }) => (
        <button type="button" key={key} onClick={() => open("abilities", key)}>
          <span><AbilityMark ability={key} />{name}</span>
          <strong>{fields[key + "Score"]}</strong><b>{fields[key + "Mod"]}</b>
          <span data-trained={fields[key + "SaveP"] || undefined}>
            {fields[key + "Save"]}{fields[key + "SaveP"] && <span className="visually-hidden">, trained save</span>}
          </span>
        </button>
      ))}
    </div>
    <SheetLink open={open} page="abilities" label="Ability details" icon="abilities" />
  </>} right={<>
    <h2 className="leaf-title">Skills</h2>
    <div className="leaf-list ledger-skills">
      {SKILLS.map(({ name, ability }) => {
        const field = SHEET_SKILL_FIELD[name];
        const training = expertise.has(name) ? "Expertise" : fields[field + "P"] ? "Proficient" : "";
        return <button key={name} type="button" data-trained={training || undefined} onClick={() => open("skills", name)}>
          <i aria-hidden="true" /><span>{name}{training && <span className="visually-hidden">, {training}</span>}</span>
          <small>{ability.toUpperCase()}</small><strong>{fields[field]}</strong>
        </button>;
      })}
    </div>
    <SheetLink open={open} page="skills" label="Skill details" icon="skills" />
  </>} />;
}

export function TalentChapter({ open }: { open: OpenSheet }) {
  const { klass, card, state, whisperLimit } = useCharacterAutomation();
  const path = klass?.subclasses.find(entry => entry.id === card.subclassId);
  const features = klass ? classAbilitiesThroughLevel(klass, card.subclassId, card.level) : [];
  return <SheetSpread labels={["Class abilities", "Feats"]} left={<>
    <h2 className="leaf-title">{klass?.title || "Class abilities"}</h2>
    <div className="leaf-list ledger-list talent-list">
      {features.map((feature, index) => {
        const choice = abilityChoice(feature, state, path);
        return <button key={index} type="button" onClick={() => open("classAbilities", String(index))}>
          <span className="talent-level" aria-label={"Level " + feature.level}>{feature.level}</span>
          <span><b>{feature.name}</b>
            <small>{choice?.missing ? "Choice pending" : choice?.picks.join(", ") || feature.source || klass?.name}</small>
          </span>
          <span aria-hidden="true">›</span>
        </button>;
      })}
      {!features.length && <p>{klass?.signature || "Choose a class to unlock abilities."}</p>}
    </div>
    <SheetLink open={open} page="classAbilities" label="Class abilities" icon="features" />
  </>} right={<>
    <h2 className="leaf-title">Feats &amp; training</h2>
    <div className="leaf-list ledger-list">
      {featsOf(card).map(name => <article key={name}>
        <h3>{name}</h3><p>{FEATS.find(feat => feat.name === name)?.description}</p>
      </article>)}
      {klass && <dl className="chapter-facts">
        <div><dt>Weapons</dt><dd>{weaponProficienciesOf(card)}</dd></div>
        <div><dt>Armor</dt><dd>{klass.armorTraining.join(", ") || "None"}</dd></div>
        {!!state.weaponMasteries?.length && <div><dt>Mastery</dt><dd>{state.weaponMasteries.join(", ")}</dd></div>}
      </dl>}
    </div>
    <div className="ledger-actions">
      <SheetLink open={open} page="profile" label="Training & feats" icon="profile" />
      {(klass?.caster || whisperLimit > 0) && <SheetLink open={open} page="rites" label="Rites & Whispers" icon="rites" />}
      <SheetLink open={open} page="progress" label="Insight & level" icon="skills" />
    </div>
  </>} />;
}

export function OriginChapter({ open }: { open: OpenSheet }) {
  const { klass, background, card } = useCharacterAutomation();
  const path = klass?.subclasses.find(entry => entry.id === card.subclassId);
  return <SheetSpread labels={["Class", "Background"]} left={<>
    <h2 className="leaf-title">{klass?.title || "Hunter"}</h2>
    <div className="leaf-list ledger-list">
      <ClassArt classId={card.classId} alt="" height={152} />
      <p>{klass?.signature || "No class chosen."}</p>
      {klass && <dl className="chapter-facts">
        {path && <div><dt>Path</dt><dd>{path.name}</dd></div>}
        <div><dt>Hit die</dt><dd>d{klass.hitDie}</dd></div>
        <div><dt>Sanity dice</dt><dd>{klass.sanityDie}</dd></div>
      </dl>}
    </div>
    <SheetLink open={open} page="profile" label="Hunter & build" icon="profile" />
  </>} right={<>
    <h2 className="leaf-title">{background?.name || "Background"}</h2>
    <div className="leaf-list ledger-list">
      <div className="origin-crest"><CreatureSprite id={classCreatureId(card.classId)} size={60} /></div>
      <p className="origin-story">{background?.text || card.background || "No background chosen."}</p>
      {background && <dl className="chapter-facts">
        {background.feat && <div><dt>Origin feat</dt><dd>{background.feat}</dd></div>}
        <div><dt>Skills</dt><dd>{background.skills.join(", ")}</dd></div>
        <div><dt>Abilities</dt><dd>{background.abilityScores.join(" · ").toUpperCase()}</dd></div>
      </dl>}
    </div>
    <SheetLink open={open} page="profile" label="Origin & training" icon="profile" />
  </>} />;
}
