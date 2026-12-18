import { ItemEngraving } from "../appsheet/ItemEngraving";

export type EquipmentGlyph = "armor" | "weapon" | "storage" | "gear" | "empty";

export function SlotGlyph({ kind, name }: { kind?: EquipmentGlyph; name: string }) {
  return <ItemEngraving name={name} category={kind === "armor" ? "Armor" : kind === "weapon" ? "Weapon" : "Gear"} />;
}

export function CharacterSheetEquipmentSocket({
  label, name, detail, kind, disabled, onClick, compact,
}: {
  label?: string;
  name?: string;
  detail?: string;
  kind?: EquipmentGlyph;
  disabled?: boolean;
  onClick: () => void;
  compact?: boolean;
}) {
  return <button type="button"
    className={`character-sheet-equipment-socket${name ? " is-filled" : " is-empty"}${compact ? " is-compact" : ""}`}
    disabled={disabled} onClick={onClick}>
    <span className="character-sheet-slot-glyph" aria-hidden="true">
      {name ? <SlotGlyph name={name} kind={kind} /> : disabled ? "—" : "+"}
    </span>
    <span className="character-sheet-slot-copy">
      {label && <small>{label}</small>}
      <strong>{name ?? (disabled ? "Empty" : "Add item")}</strong>
      {detail && <em>{detail}</em>}
    </span>
    {!disabled && <span aria-hidden="true">›</span>}
  </button>;
}
