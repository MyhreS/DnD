import type { OfferUndo } from "../../hooks/useAttackUndo";
import { thrownList } from "../../lib/attackSupplies";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";

/** Weapons thrown this fight and not yet picked up — they're out of the pack
 * (and its weight) until "Pick up" puts them back. */
export function ThrownWeapons({ offerUndo }: { offerUndo: OfferUndo }) {
  const { card, readOnly, pickUpWeapon } = useCharacterAutomation();
  const thrown = thrownList(card);
  if (!thrown.length) return null;
  const pickUp = (id: string, name: string, qty: number) => {
    pickUpWeapon(id, qty);
    offerUndo(`Picked up ${qty} × ${name}`, { type: "throw", id, count: qty });
  };
  return <section className="attacks-thrown" aria-labelledby="attacks-thrown" data-testid="attacks-thrown">
    <h3 id="attacks-thrown">Thrown — pick up later</h3>
    <ul>
      {thrown.map(({ id, name, qty }) => <li key={id}>
        <span><b>{name}</b> <small>× {qty}</small></span>
        {!readOnly && <span className="attacks-thrown-actions">
          <button type="button" className="attack-pickup" data-haptic="light" onClick={() => pickUp(id, name, 1)}>Pick up</button>
          {qty > 1 && <button type="button" className="attack-pickup" data-haptic="light" onClick={() => pickUp(id, name, qty)}>All {qty}</button>}
        </span>}
      </li>)}
    </ul>
  </section>;
}
