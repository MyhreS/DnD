import { useState } from "react";
import { ABILITIES } from "@/data/abilities";
import { SHEET_SKILL_FIELD, SKILLS } from "@/features/hunter/lib/activeSkills";
import { breakdownFor } from "../../lib/calculationBreakdowns";
import { skillProficiencyState } from "../../lib/characterAutomation";
import { ExplainValue } from "../character-sheet/CharacterSheetExplain";
import { SheetSections } from "../character-sheet/SheetSections";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { AbilityMark } from "./AbilityMark";
import { AbilityPurchase } from "./AbilityPurchase";
import type { AppSheetModel } from "./appSheetShared";

export function AppAbilitiesSection({ model, view, entry, creation }: {
  model: AppSheetModel;
  view: "skills" | "abilities";
  entry?: string;
  creation?: boolean;
}) {
  const { state } = useCharacterAutomation();
  if (view === "skills") return <SkillList entry={entry} />;
  if (model.readOnly || state.setupComplete) return <AbilityList entry={entry} />;
  if (creation) return <AbilityPurchase />;
  return <div className="character-sheet-resource-layout">
    <SheetSections label="Ability setup" initial={entry ? "Scores" : "Point buy"} sections={{
      "Point buy": <AbilityPurchase />,
      Scores: <AbilityList entry={entry} />,
    }} />
  </div>;
}

function AbilityList({ entry }: { entry?: string }) {
  const { result: { fields }, card } = useCharacterAutomation();
  return <div className="ability-list">
    <div className="ability-head"><span>Ability</span><span>Score</span><span>Mod</span><span>Save</span></div>
    {ABILITIES.map(({ key, name, description }) =>
      <div className="ability-row" key={key} data-entry={key === entry || undefined}>
        <div>
          <AbilityMark ability={key} />
          <span><b>{name}</b><small>{description}</small></span>
        </div>
        {["Score", "Mod", "Save"].map(part =>
          <span key={part} data-trained={part === "Save" && fields[key + "SaveP"] === true || undefined}>
            <ExplainValue breakdown={breakdownFor(card, key + part)}>{fields[key + part]}</ExplainValue>
          </span>)}
      </div>)}
    <footer><i aria-hidden="true" /> Trained save <span>Select a value for its calculation.</span></footer>
  </div>;
}

function SkillList({ entry }: { entry?: string }) {
  const { result: { fields }, card } = useCharacterAutomation();
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const { expertise } = skillProficiencyState(card);
  const matches = SKILLS.filter(({ name, ability, description }) => {
    const trained = fields[SHEET_SKILL_FIELD[name] + "P"];
    if (filter === "Trained" && !trained || filter === "Expertise" && !expertise.has(name)) return false;
    return [name, ability, description].join(" ").toLowerCase().includes(search.trim().toLowerCase());
  });
  return <div className="skill-index">
    <div className="skill-tools">
      <input aria-label="Search skills" type="search" placeholder="Search skills" value={search}
        onChange={event => setSearch(event.currentTarget.value)} />
      <div role="group" className="sheet-filters" aria-label="Filter skills">
        {["All", "Trained", ...(expertise.size ? ["Expertise"] : [])].map(option =>
          <button key={option} type="button" aria-pressed={option === filter} onClick={() => setFilter(option)}>{option}</button>)}
      </div>
    </div>
    <div className="skill-register">
      {matches.map(({ name, description, ability }) => {
        const field = SHEET_SKILL_FIELD[name];
        const training = expertise.has(name) ? "Expertise" : fields[field + "P"] ? "Proficient" : null;
        return <div key={name} data-entry={entry === name || undefined} data-trained={training}>
          <ExplainValue className="skill-row" breakdown={breakdownFor(card, field)} description={[training, description].filter(Boolean).join(". ")}>
            <AbilityMark ability={ability} />
            <span><b>{name}</b> <em>{ability.toUpperCase()}{training && " · " + training}</em><small>{description}</small></span>
            <strong>{fields[field]}</strong>
          </ExplainValue>
        </div>;
      })}
      {!matches.length && <p role="status">No skills match this search.</p>}
    </div>
  </div>;
}
