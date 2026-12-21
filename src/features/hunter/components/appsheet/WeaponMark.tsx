import "./weapon-mark.css";

/** "Proficient ✓" / "Not proficient" inline on an item row. */
export function WeaponMark({ proficient }: { proficient: boolean }) {
  return <em className="inventory-trained" data-trained={proficient || undefined}>{proficient ? "Proficient ✓" : "Not proficient"}</em>;
}
