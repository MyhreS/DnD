import type { OfferUndo } from "../../hooks/useAttackUndo";
import type { WeaponAttack } from "../../lib/hunterAttacks";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";

const one = (name: string) => name.replace(/s$/, "");

/** Fire / Throw on a weapon card, so a shot or a thrown knife comes off the
 * pack without leaving the Attacks page. Every action offers an Undo. */
export function AttackSupplies({ attack, offerUndo }: { attack: WeaponAttack; offerUndo: OfferUndo }) {
  const { readOnly, changeQty, throwWeapon, pickUpWeapon, card } = useCharacterAutomation();
  const { supply } = attack;
  if (supply) {
    const plural = `${supply.kind.toLowerCase()}s`;
    if (!supply.stacks.length) return <div className="attack-supplies" data-empty data-testid="attack-ammo">
      <p><b>No {plural} in pack</b> <small>Out of ammo</small></p>
      {!readOnly && supply.defaultId && <button type="button" className="attack-supply-add" data-haptic="light"
        onClick={() => changeQty(supply.defaultId!, 1)}>Add {supply.kind}s</button>}
    </div>;
    return <div className="attack-supplies" data-testid="attack-ammo">
      {supply.stacks.map((stack) => <div key={stack.id} className="attack-ammo-line" data-empty={!stack.count || undefined}>
        <p><small>{stack.name}</small><strong data-testid="attack-ammo-count">{stack.count}</strong></p>
        {!readOnly && <>
          <span className="appsheet-stepper attack-ammo-adjust">
            <button type="button" data-haptic aria-label={`Remove 1 ${one(stack.name)}`} disabled={!stack.count} onClick={() => changeQty(stack.id, -1)}>−</button>
            <button type="button" data-haptic aria-label={`Add 1 ${one(stack.name)}`} onClick={() => changeQty(stack.id, 1)}>+</button>
          </span>
          <button type="button" className="attack-fire" data-haptic="success" disabled={!stack.count}
            aria-label={`Fire ${attack.name}: use 1 ${one(stack.name)}`}
            onClick={() => {
              changeQty(stack.id, -1);
              offerUndo(`Fired 1 ${one(stack.name)} · ${stack.name} ${stack.count - 1}`, { type: "qty", id: stack.id, delta: 1 });
            }}>{stack.count ? <>Fire <small>−1 {one(stack.name)}</small></> : "Out of ammo"}</button>
        </>}
      </div>)}
    </div>;
  }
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
