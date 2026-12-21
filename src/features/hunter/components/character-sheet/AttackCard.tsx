import type { OfferUndo } from "../../hooks/useAttackUndo";
import type { WeaponAttack } from "../../lib/hunterAttacks";
import { AttackSupplies } from "./AttackSupplies";
import { masteryBadge } from "../../lib/weaponMastery";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { itemPage } from "../appsheet/inventoryPages";
import { ExplainValue } from "./CharacterSheetExplain";
import { useCharacterSheetPageNavigation } from "./characterSheetPageNavigation";

/** One weapon as a roll guide: what to roll to hit and for damage (each tap
 * shows how it is worked out), then range, crits, ammo, mastery and riders. */
export function AttackCard({ attack, focused, offerUndo }: { attack: WeaponAttack; focused?: boolean; offerUndo: OfferUndo }) {
  const { card } = useCharacterAutomation();
  const navigation = useCharacterSheetPageNavigation();
  const details = attack.id === "unarmed-strike" ? undefined : itemPage(card, attack.id);
  const ammo = attack.supply ? null : attack.ammo?.length ? attack.ammo.map(({ name, count }) => `${name}: ${count}`).join(" · ") : attack.ammo ? "No ammunition" : null;
  const facts = [
    attack.range,
    attack.twoHanded && `Two hands ${attack.twoHanded}`,
    attack.critical && `Crit ${attack.critical}`,
  ].filter(Boolean);
  return <article className="attack-card" data-held={attack.held || undefined} data-entry={focused || undefined} data-testid="attack-card">
    <header>
      <span>
        <b>{attack.name}{attack.qty > 1 && <small> × {attack.qty}</small>}</b>
        <small>{[attack.held && "In hand", attack.kind, attack.ability && `uses ${attack.ability}`].filter(Boolean).join(" · ")}</small>
      </span>
      <span className="attack-badges">
        {attack.training && <ExplainValue className="attack-training" breakdown={attack.training}>
          <span data-trained={attack.proficient || undefined}>{attack.proficient ? "Proficient ✓" : "Not proficient"}</span>
        </ExplainValue>}
        {attack.masteryStatus && <ExplainValue className="attack-training" breakdown={attack.masteryStatus.breakdown}>
          <span data-testid="attack-mastery" data-mastery data-trained={attack.masteryStatus.mastered || undefined}>
            {masteryBadge(attack.masteryStatus.mastered, attack.masteryStatus.property)}
          </span>
        </ExplainValue>}
      </span>
      {details && <button type="button" className="attack-details" onClick={() => navigation.pushPage(details)} aria-label={`${attack.name}: item details`}>Details ›</button>}
    </header>
    <div className="attack-rolls">
      <ExplainValue className="attack-roll" breakdown={attack.toHit.breakdown}>
        <small>To hit</small><strong>{attack.toHit.text}</strong>
      </ExplainValue>
      <ExplainValue className="attack-roll" breakdown={attack.damage.breakdown}>
        <small>Damage</small><strong>{attack.damage.text}</strong>{attack.damageType && <em>{attack.damageType}</em>}
        {attack.ammoDamage && <span className="attack-ammo-damage" data-testid="attack-ammo-damage">
          <b>{attack.ammoDamage.text}</b> {attack.ammoDamage.againstShort ? `vs ${attack.ammoDamage.againstShort}` : attack.ammoDamage.ammo}
        </span>}
      </ExplainValue>
    </div>
    {(facts.length > 0 || ammo) && <p className="attack-facts">
      {facts.map((fact) => <span key={String(fact)}>{fact}</span>)}
      {ammo && <span data-empty={!attack.ammo?.length || undefined}>{ammo}</span>}
    </p>}
    <AttackSupplies attack={attack} offerUndo={offerUndo} />
    {attack.properties.length > 0 && <p className="attack-properties">{attack.properties.join(" · ")}</p>}
    {!attack.proficient && <p className="attack-warning">Not proficient: no Proficiency Bonus to hit. Tap the badge for why.</p>}
    {attack.heavy && <p className="attack-warning">Heavy: below 13 in its ability, attacks have Disadvantage.</p>}
    {attack.masteryStatus?.mastered && <p className="attack-mastery"><b>{attack.masteryStatus.property}:</b> {attack.masteryStatus.effect}</p>}
    {attack.riders.length > 0 && <div className="attack-riders" aria-label="Extra damage you can add">
      {attack.riders.map((rider) => <ExplainValue key={rider.label} className="attack-rider" breakdown={rider.breakdown}>
        <strong>{rider.value}</strong><small>{rider.label}</small>
      </ExplainValue>)}
    </div>}
  </article>;
}
