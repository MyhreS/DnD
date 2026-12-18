import { useState } from "react";
import { ITEM_BY_ID } from "@/data/items";
import { STORAGE_BY_ITEM_ID } from "@/data/storage";
import { armorFor } from "@/lib/customItems";
import { availableSlotAssignmentOptions, computeSlots, MAX_UNITS_PER_ENTRY, slotAssignmentOptions, type SlotAssignmentOption } from "@/lib/slots";
import type { Item, SlotAssignment } from "@/types";
import { slotStateWithout } from "../../lib/equipmentChanges";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { useCharacterSheetPageNavigation } from "../character-sheet/characterSheetPageNavigation";
import { equipmentSections } from "../character-sheet/equipmentSlots";
import { slotPage } from "../character-sheet/equipmentPages";
import { EquipmentMark } from "../character-sheet/EquipmentMark";

function WornPlacement({ item }: { item: Item }) {
  const { card } = useCharacterAutomation();
  const navigation = useCharacterSheetPageNavigation();
  const armor = armorFor(card, item.id);
  const storage = STORAGE_BY_ITEM_ID[item.id];
  const slots = equipmentSections(card).flatMap(group => group.slots);
  const active = slots.find(slot => slot.item?.id === item.id);
  const compatible = slots.filter(({ key, target }) => {
    if (storage) return key === storage.gives.location;
    if (armor?.category === "Main Armor") return target.kind === "main";
    if (armor?.category === "Extra") return target.kind === "extra" && target.subcategory === armor.subcategory;
    return armor?.category === "Add-on Armor" && target.kind === "addon";
  });
  const free = compatible.find(entry => !entry.item);
  const choices = active ? [active] : free ? [free] : compatible;
  if (!choices.length) return null;
  return <section className="item-location" aria-label="Equipment">
    <h4>{active ? "Equipped" : choices.length === 1 ? "Wear this item" : "Choose a piece to replace"}</h4>
    {choices.map(slot => <button key={slot.key} type="button" className="item-wear"
      onClick={() => navigation.pushPage(slotPage(slot, item.id))}>
      <EquipmentMark item={slot.item} fallback={slot.silhouette} />
      <span><small>{slot.label}</small>{active ? "Manage equipment" : slot.item ? "Compare with " + slot.item.name : "Preview equipment"}</span>
      <span aria-hidden="true">›</span>
    </button>)}
  </section>;
}

function Destinations({ options, move }: { options: SlotAssignmentOption[]; move: (target: SlotAssignment) => void }) {
  const groups = new Map<string, SlotAssignmentOption[]>();
  for (const option of options) {
    const container = option.value.split(":")[1] ?? "";
    const group = groups.get(container) ?? [];
    group.push(option);
    groups.set(container, group);
  }
  return Array.from(groups, ([id, entries]) => {
    const label = id ? ITEM_BY_ID[id]?.name ?? id : "On your Hunter";
    return <div key={label} className="item-slots">
      <h5>{label}</h5>
      <div className="item-destinations" data-container={!!id} role="group" aria-label={label}>
        {entries.map(option => <button type="button" key={option.value} data-haptic="success"
          aria-label={`Place in ${option.label}`} onClick={() => move(option.value)}>
          {id ? "Slot " + option.value.split(":")[2] : <><span aria-hidden="true">+</span>{option.label}</>}
        </button>)}
      </div>
    </div>;
  });
}

function CarriedPlacement({ item, qty }: { item: Item; qty: number }) {
  const { card, equip } = useCharacterAutomation();
  const placed = computeSlots(card).placedAssignments[item.id] ?? [];
  const copies = Array.from({ length: Math.min(qty, MAX_UNITS_PER_ENTRY) }, (_, index) => index);
  const [selected, select] = useState(() => copies.find(index => !placed[index]) ?? 0);
  const index = Math.min(selected, copies.length - 1);
  const current = placed[index];
  const labels = slotAssignmentOptions(item.carry, card.equippedStorageIds, item.id, item.slotLocation, card.customItems);
  const replace = { id: item.id, index };
  const freed = { ...card, ...slotStateWithout(card, replace) };
  const available = availableSlotAssignmentOptions(freed, item.id, index, item.carry, item.slotLocation)
    .filter(option => option.value !== current);
  const placement = (copy: number) => labels.find(option => option.value === placed[copy])?.label ?? "Unassigned";
  function move(target: SlotAssignment) {
    equip({ kind: "gear", id: item.id, index, target });
  }
  return <section className="item-location" aria-label="Carrying slots">
    <h4>Carrying slots</h4>
    {qty > 1 && <div className="item-copies" role="group" aria-label="Choose a copy">
      {copies.map(copy => <button key={copy} type="button" aria-pressed={index === copy} onClick={() => select(copy)}>
        <small>Copy {copy + 1}</small>{placement(copy)}
      </button>)}
    </div>}
    {qty > copies.length && <p>{qty - copies.length} more in the pack. Choose from the first {copies.length} to fill slots.</p>}
    <div className={qty > 1 ? "appsheet-visually-hidden" : "item-current-location"} role="status">
      <span>{qty > 1 ? "Copy " + (index + 1) + " · " : "Location"}</span>
      <strong>{placement(index)}</strong>
    </div>
    {available.length ? <Destinations options={available} move={move} /> : <p>No other free slot fits this item.</p>}
    {current && <button className="sheet-secondary" type="button" onClick={() =>
      equip({ kind: "gear", id: "", target: current, replace })}>Unassign</button>}
  </section>;
}

export function InventoryPlacement({ item, qty }: { item: Item; qty: number }) {
  const { readOnly } = useCharacterAutomation();
  if (readOnly) return null;
  if (item.category === "Armor" || STORAGE_BY_ITEM_ID[item.id]) return <WornPlacement item={item} />;
  return item.carry !== "Insignificant" && qty > 0 ? <CarriedPlacement item={item} qty={qty} /> : null;
}
