import type { CharacterSheetPageSpec } from "./characterSheetPageNavigation";
import type { HunterCard } from "@/types";
import { compactEquipment } from "../../hooks/useCompactEquipment";
import { EquipmentSlotPage } from "./EquipmentSlotPage";
import { equipmentSections, findSlot, type EquipmentSlot } from "./equipmentSlots";

export function slotPage(slot: EquipmentSlot, firstItem?: string): CharacterSheetPageSpec {
  return {
    id: "gear-" + slot.key,
    title: slot.container ? slot.container + " · " + slot.label : slot.label,
    content: <EquipmentSlotPage pageFor={slotPage} slotKey={slot.key} firstItem={firstItem} />,
  };
}

export function initialEquipmentPage(card: HunterCard, entry: string) {
  if (!compactEquipment() || !entry.startsWith("worn:")) return undefined;
  return slotPage(findSlot(equipmentSections(card).flatMap(group => group.slots), entry));
}
