import "./weapon-mark.css";

/** "Proficient ✓" / "Not proficient" inline on an item row, and beside it
 * "Mastery: Slow ✓" / "No mastery" when the mastery is known. */
export function WeaponMark({ proficient, mastery }: { proficient: boolean; mastery?: { mastered: boolean; label: string } }) {
  return <>
    <em className="inventory-trained" data-trained={proficient || undefined}>{proficient ? "Proficient ✓" : "Not proficient"}</em>
    {mastery && <> · <em className="inventory-trained" data-mastery data-trained={mastery.mastered || undefined}>{mastery.label}</em></>}
  </>;
}
