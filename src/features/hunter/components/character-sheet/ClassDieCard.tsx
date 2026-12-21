import type { ClassDie } from "../../lib/classDice";
import { RulesButton } from "./ClassDieRules";
import { ExplainValue } from "./CharacterSheetExplain";

/** One class feature (a die, uses or a bonus): what to roll, how many uses and how they come back, then
 * every way this hunter can spend it now (tap one for its rules text) and a
 * muted teaser for the next use still to unlock. */
export function ClassDieCard({ die }: { die: ClassDie }) {
  const { uses, next, rest, extras } = die.actions;
  return <li className="class-die" data-testid={`class-die-${die.key}`}>
    <div className="class-die-head">
      <span><b>{die.label}</b><small>{die.detail}</small></span>
      <ExplainValue className="attack-die" breakdown={die.breakdown}><small>{die.caption}</small><strong>{die.roll}</strong><small>{die.uses}</small></ExplainValue>
    </div>
    {(die.usesDetail || rest) && <p className="class-die-recharge">
      {die.usesDetail && <span>{die.usesDetail}</span>}
      {rest && <span>Recharge: {rest}</span>}
    </p>}
    {uses.length > 0 && <ul className="class-die-uses" aria-label={`Ways to use ${die.label}`}>
      {uses.map((use) => <li key={use.name}>
        <RulesButton className="class-die-use" entry={{ name: use.name, source: use.source, facts: [use.cost, use.dice], rules: use.rules }}>
          <b>{use.name}</b>
          <span className="class-die-use-cost">{use.cost} · {use.dice}</span>
          <small>{use.effect}</small>
        </RulesButton>
      </li>)}
    </ul>}
    {extras.map((extra) => <RulesButton key={extra.text} className="class-die-extra" entry={{ name: extra.feature, source: `Level ${extra.level}`, rules: extra.rules }}>
      <small>{extra.text}</small>
    </RulesButton>)}
    {next && <p className="class-die-next" data-testid="class-die-next">At level {next.level}: <b>{next.name}</b> · {next.effect}</p>}
  </li>;
}
