import type { OfferUndo } from "../../hooks/useAttackUndo";
import type { WeaponAttack } from "../../lib/hunterAttacks";
import { AttackAmmo } from "./AttackAmmo";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";

/** Fire / Throw on a weapon card, so a shot or a thrown knife comes off the
 * pack without leaving the Attacks page. Every action offers an Undo. */
export function AttackSupplies({ attack, offerUndo }: { attack: WeaponAttack; offerUndo: OfferUndo }) {
  const { readOnly, throwWeapon, pickUpWeapon, card } = useCharacterAutomation();
  const { supply } = attack;
  if (supply) return <AttackAmmo attack={attack} supply={supply} offerUndo={offerUndo} />;
  if (!attack.throwable || readOnly) return attack.thrown ? <p className="attack-thrown-note">{attack.thrown} thrown</p> : null;
  return <div className="attack-supplies" data-testid="attack-throw">
    <div className="attack-ammo-line">
      <p><small>In pack</small><strong>{attack.qty}</strong>{attack.thrown > 0 && <em>{attack.thrown} thrown</em>}</p>
      {attack.thrown > 0 && <button type="button" className="attack-pickup" data-haptic="light" onClick={() => {
        pickUpWeapon(attack.id);
        offerUndo(`Picked up 1 ${attack.name}`, { type: "throw", id: attack.id, count: 1 });
      }}>Pick up</button>}
      <button type="button" className="attack-fire" data-haptic="success" aria-label={`Throw ${attack.name}: removes 1 from the pack`} onClick={() => {
        const slots = card.slotAssignments?.[attack.id];
        throwWeapon(attack.id);
        offerUndo(`Threw 1 ${attack.name}${attack.qty > 1 ? ` · ${attack.qty - 1} left` : ""}`, { type: "pickup", id: attack.id, count: 1, slots });
      }}>Throw <small>−1</small></button>
    </div>
  </div>;
}
