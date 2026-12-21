import type { AttackUndo } from "../../hooks/useAttackUndo";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";

/** "Fired 1 Bullet · Bullets 11 — Undo", for a few seconds after a quick action. */
export function AttackUndoBar({ undo, onDone }: { undo: AttackUndo; onDone: () => void }) {
  const { changeQty, pickUpWeapon, throwWeapon } = useCharacterAutomation();
  const run = () => {
    const { action } = undo;
    if (action.type === "qty") changeQty(action.id, action.delta);
    else if (action.type === "pickup") pickUpWeapon(action.id, action.count, action.slots);
    else throwWeapon(action.id, action.count);
    onDone();
  };
  return <p className="attacks-undo" role="status" data-testid="attacks-undo">
    <span>{undo.label}</span>
    <button type="button" data-haptic="light" onClick={run}>Undo</button>
  </p>;
}
