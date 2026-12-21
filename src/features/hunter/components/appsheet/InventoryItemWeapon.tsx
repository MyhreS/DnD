import { WEAPON_MASTERY_DESCRIPTIONS, WEAPON_PROPERTY_DESCRIPTIONS, type WeaponFacts } from "@/data/weapons";
import { formatModifier } from "@/data/abilities";
import { isWeaponProficient, weaponAttackBonus, weaponAttackParts, weaponProficienciesOf } from "@/lib/character";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { ExplainValue } from "../character-sheet/CharacterSheetExplain";
import { weaponBreakdown } from "../../lib/calculationBreakdowns";
import { weaponDamageBreakdown } from "../../lib/classBreakdowns";
import { propertyNames, weaponRange, weaponRiders } from "../../lib/hunterAttacks";
import { ItemStat } from "./InventoryItemParts";

/** A weapon's item page: the numbers you roll, what its properties and
 * mastery do, and the bonuses this hunter can add. */
export function InventoryItemWeapon({ name, facts, custom }: { name: string; facts: WeaponFacts; custom?: { attackBonus?: string; damage?: string } }) {
  const { card, klass, state } = useCharacterAutomation();
  const parts = weaponAttackParts(card, facts);
  const range = weaponRange(facts);
  const mastered = (state.weaponMasteries ?? []).includes(name);
  const hasMastery = facts.mastery && facts.mastery !== "—";
  const classCovers = klass ? isWeaponProficient(klass.weaponProficiencies, facts) : true;
  const heavy = /Heavy/.test(facts.properties) && (facts.attack === "Melee" ? card.abilities.str < 13 : card.abilities.dex < 13);
  const bonuses = weaponRiders(card, klass, facts);

  return <>
    <div className="item-detail-stats">
      <ItemStat label="Attack" caption="to hit">
        {custom?.attackBonus || <ExplainValue breakdown={weaponBreakdown(card, name, facts)}>{formatModifier(weaponAttackBonus(card, facts))}</ExplainValue>}
      </ItemStat>
      <ItemStat label="Damage" caption={facts.damageType}>
        {custom?.damage || <ExplainValue breakdown={weaponDamageBreakdown(card, name, facts)}>{`${facts.damage} ${formatModifier(parts.abilityMod)}`}</ExplainValue>}
      </ItemStat>
      <ItemStat label={facts.attack === "Ranged" ? "Range" : "Reach"} caption={range.caption}>{range.value}</ItemStat>
      <ItemStat label="Uses" caption={`${parts.ability} modifier ${formatModifier(parts.abilityMod)}`}>{parts.ability.slice(0, 3).toUpperCase()}</ItemStat>
    </div>

    <p className={`item-detail-callout ${parts.proficient ? "is-good" : "is-warning"}`}>
      <b>{parts.proficient ? "Proficient ✓" : "Not proficient"} · {facts.category} {facts.attack}</b>
      {parts.proficient
        ? classCovers
          ? `${klass?.title ?? "Your class"} is trained in ${klass?.weaponProficiencies ?? "this weapon"}, and this is a ${facts.category} weapon. Your Proficiency Bonus is added to hit.`
          : "Your Zealot path or a feat gives you Martial weapon training. Your Proficiency Bonus is added to hit."
        : `You are proficient with ${weaponProficienciesOf(card) || "other weapons"}; this is a ${facts.category} weapon. You can still use it, without your Proficiency Bonus.`}
    </p>
    {heavy && <p className="item-detail-callout is-warning"><b>Too heavy for you</b>Heavy needs {facts.attack === "Melee" ? "Strength" : "Dexterity"} 13. Below that, attack rolls with it have Disadvantage.</p>}

    {hasMastery && <section className={`item-detail-feature ${mastered ? "is-active" : ""}`}>
      <header><small>Weapon Mastery</small><b>{facts.mastery}</b><em>{mastered ? "You have mastered it" : "Not one of your masteries"}</em></header>
      <p>{WEAPON_MASTERY_DESCRIPTIONS[facts.mastery]}</p>
    </section>}

    {propertyNames(facts.properties).length > 0 && <section className="item-detail-section">
      <h4>Properties</h4>
      <div className="item-detail-properties">
        {propertyNames(facts.properties).map((property) => <section key={property}>
          <b>{property}</b>
          <p>{WEAPON_PROPERTY_DESCRIPTIONS[property]}</p>
        </section>)}
      </div>
    </section>}

    {bonuses.length > 0 && <section className="item-detail-section">
      <h4>Damage you can add</h4>
      <ul className="item-detail-bonuses">
        {bonuses.map((bonus) => <li key={bonus.label}><span><b>{bonus.label}</b><small>{bonus.detail}</small></span><strong>{bonus.value}</strong></li>)}
      </ul>
    </section>}
  </>;
}
