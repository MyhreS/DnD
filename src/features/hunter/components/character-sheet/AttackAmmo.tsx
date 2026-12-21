import type { OfferUndo } from "../../hooks/useAttackUndo";
import { ammoDamageText, loadedStack, type AmmoSupply } from "../../lib/attackSupplies";
import type { WeaponAttack } from "../../lib/hunterAttacks";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";

const one = (name: string) => name.replace(/s$/, "");

/** An Ammunition weapon's rounds: pick which stack is loaded (remembered per
 * weapon), see its count and what it adds, and Fire to spend one. */
export function AttackAmmo({ attack, supply, offerUndo }: { attack: WeaponAttack; supply: AmmoSupply; offerUndo: OfferUndo }) {
  const { card, readOnly, changeQty, loadAmmo } = useCharacterAutomation();
  const loaded = loadedStack(card, attack.id, supply);
  if (!loaded) return <div className="attack-supplies" data-empty data-testid="attack-ammo">
    <p><b>No {supply.kind.toLowerCase()}s in pack</b> <small>Out of ammo</small></p>
    {!readOnly && supply.defaultId && <button type="button" className="attack-supply-add" data-haptic="light"
      onClick={() => changeQty(supply.defaultId!, 1)}>Add {supply.kind}s</button>}
  </div>;
  return <div className="attack-supplies" data-testid="attack-ammo">
    {supply.stacks.length > 1 && <div className="attack-ammo-choice" role="radiogroup" aria-label={`${attack.name}: ammunition to fire`}>
      {supply.stacks.map((stack) => <button key={stack.id} type="button" role="radio" aria-checked={stack.id === loaded.id}
        disabled={readOnly && stack.id !== loaded.id} data-haptic="light" onClick={() => loadAmmo(attack.id, stack.id)}>
        {stack.name} <b>{stack.count}</b>
      </button>)}
    </div>}
    <div className="attack-ammo-line">
      <p><small>{loaded.name}</small><strong data-testid="attack-ammo-count">{loaded.count}</strong></p>
      {!readOnly && <>
        <span className="appsheet-stepper attack-ammo-adjust">
          <button type="button" data-haptic aria-label={`Remove 1 ${one(loaded.name)}`} onClick={() => changeQty(loaded.id, -1)}>−</button>
          <button type="button" data-haptic aria-label={`Add 1 ${one(loaded.name)}`} onClick={() => changeQty(loaded.id, 1)}>+</button>
        </span>
        <button type="button" className="attack-fire" data-haptic="success" aria-label={`Fire ${attack.name}: use 1 ${one(loaded.name)}`}
          onClick={() => {
            changeQty(loaded.id, -1);
            offerUndo(`Fired 1 ${one(loaded.name)} · ${loaded.name} ${loaded.count - 1}`, { type: "qty", id: loaded.id, delta: 1 });
          }}>Fire <small>−1 {one(loaded.name)}</small></button>
      </>}
    </div>
    {loaded.damage && <p className="attack-ammo-effect" data-testid="attack-ammo-effect">
      <b>{ammoDamageText(loaded.damage)}</b> {loaded.damage.against && `against ${loaded.damage.against}`}{loaded.damage.note && `, ${loaded.damage.note}`}. <small>Added to the damage roll above.</small>
    </p>}
  </div>;
}
