import { itemPriceLabel } from "@/data/items";
import { STORAGE_BY_ITEM_ID } from "@/data/storage";
import { armorFor } from "@/lib/customItems";
import type { EquipmentChange } from "../../lib/equipmentChanges";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { EquipmentMark } from "./EquipmentMark";
import { EquipmentStats } from "./EquipmentStats";
import type { EquipmentChoice } from "./equipmentChoices";
import type { EquipmentSlot } from "./equipmentSlots";

export function EquipmentCompare({ choice, slot, apply, openStorage }: {
  choice?: EquipmentChoice;
  slot: EquipmentSlot;
  apply: (change: EquipmentChange) => void;
  openStorage: (id: string) => void;
}) {
  const { card, readOnly } = useCharacterAutomation();
  const preview = choice && choice.source !== "Equipped";
  const item = choice?.item;
  const armor = item && armorFor(card, item.id);
  const storage = item && STORAGE_BY_ITEM_ID[item.id];
  const studs = !!slot.studded && !preview;
  const facts = item && [
    armor ? (armor.category === "Extra" ? armor.subcategory : armor.ac) : item.carry,
    item.weightLb + (studs ? 5 : 0) + " lb",
    studs && "Studded",
    storage && storage.gives.count + (storage.gives.count === 1 ? " slot" : " slots"),
    choice.source === "Catalogue" && itemPriceLabel(item.priceGp),
  ].filter(Boolean);
  const replace = !!slot.item && !!preview;
  return <section className="loadout-inspect" aria-label="Item details">
    <div className="loadout-description" key={choice?.key} aria-live="polite" aria-atomic="true">
      <header>
        <div className="loadout-engraving"><EquipmentMark item={item} fallback={slot.silhouette} /></div>
        <div>
          <small>{preview ? "Preview" : item ? "Equipped" : "Empty slot"}</small>
          <h3>{choice?.name ?? slot.label}</h3>
          <span>{facts?.join(" · ")}</span>
        </div>
      </header>
      {replace && <p className="loadout-replace">Replaces {slot.name ?? slot.item?.name}</p>}
      {item?.note && <p>{item.note}</p>}
      {armor?.impression && <p className="loadout-impression">{armor.impression}</p>}
      {studs && <p>Studs add 5 lb and give disadvantage on Stealth checks to hide or move silently.</p>}
      {!item && <p>{slot.hint}</p>}
      <EquipmentStats change={preview ? choice.change : undefined} />
    </div>
    {choice && <footer className="loadout-actions">
      {storage && !preview && <button type="button" className="sheet-secondary" onClick={() => openStorage(storage.itemId)}>Contents</button>}
      {!readOnly && slot.target.kind === "addon" && !preview && <button type="button" className="sheet-secondary"
        onClick={() => apply({ kind: "studs", id: choice.item.id })}>{studs ? "Remove studs" : "Add studs · +5 lb"}</button>}
      {!readOnly && <button type="button" className={preview ? "sheet-primary" : "sheet-secondary"}
        data-haptic="success" onClick={() => apply(choice.change)}>
        {preview ? replace ? "Replace" : "Equip" : "Unequip"}
      </button>}
    </footer>}
  </section>;
}
