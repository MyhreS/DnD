import { STORAGE_BY_ITEM_ID } from "@/data/storage";
import { maxAddonPieces, studdedAddonIdsOf } from "@/lib/character";
import { armorFor, itemFor } from "@/lib/customItems";
import type { ExtraSubcategory, HunterCard, Item, SlotAssignment, SlotLocation } from "@/types";
import type { ArmorTarget, GearTarget, SlotReplacement } from "../../lib/equipmentChanges";
import { carryingUnits, unitLabel, type CarryUnit } from "./characterSheetCarrying";

export interface EquipmentSlot {
  key: string;
  label: string;
  hint: string;
  container?: string;
  silhouette: string;
  target: ArmorTarget | GearTarget;
  item?: Item;
  name?: string;
  studded?: boolean;
}

interface Section {
  title: string;
  status?: string;
  storageId?: string;
  slots: EquipmentSlot[];
}

const extras: [ExtraSubcategory, string, string][] = [
  ["Head Gear", "Head", "Cavalier Hat"], ["Scarf", "Scarf", "Scarf"], ["Gloves", "Gloves", "Gloves"],
  ["Boots", "Boots", "Boots"], ["Robe", "Robe", "Robe"],
];

const body: [SlotLocation, string, string, string][] = [
  ["hand", "Hands", "Gloves", "Hold two significant items or one oversized item."],
  ["back", "Back", "Backpack", "Carry one item or wear a pack or harness."],
  ["chest", "Front", "Bandolier", "Carry one item or wear a bandolier."],
  ["hip", "Hip", "Tool belt", "Carry one item or wear a tool belt."],
  ["ankle", "Ankle", "Ankle holster", "Wear a holster to carry a dagger or pistol."],
];

function armorSlots(card: HunterCard): Section[] {
  const worn: EquipmentSlot[] = [{
    key: "main", label: "Main armor", silhouette: "Hunter Leather Coat",
    hint: "Sets your base armor class. You can also go unarmored.",
    target: { kind: "main" }, item: itemFor(card, card.mainArmorId ?? ""),
  }];
  for (const [subcategory, label, silhouette] of extras) {
    const id = card.extraArmorIds?.find(entry => armorFor(card, entry)?.subcategory === subcategory);
    worn.push({
      key: subcategory, label, silhouette, hint: subcategory === "Robe" ? "Wear a robe you own or record a unique find."
        : "Wear one piece over your background garments.",
      target: { kind: "extra", subcategory }, item: id ? itemFor(card, id) : undefined,
    });
  }
  const selected = card.addonArmorIds ?? [];
  const limit = maxAddonPieces(card.mainArmorId, card.customItems);
  const studs = studdedAddonIdsOf(card);
  const pieces = Array.from({ length: Math.min(selected.length + 1, limit) }, (_, index): EquipmentSlot => ({
    key: "addon-" + index, label: "Add-on " + (index + 1), silhouette: "Pauldron",
    hint: "Layer armor over your main piece. Match a pauldron and vambrace on the same arm for a Shield Arm.",
    target: { kind: "addon", index }, item: itemFor(card, selected[index] ?? ""), studded: studs.includes(selected[index]),
  }));
  return [
    { title: "Worn", status: worn.filter(slot => slot.item).length + " / " + worn.length, slots: worn },
    { title: "Add-ons", status: selected.length + " / " + limit, slots: pieces },
  ];
}

function gearSlot(units: CarryUnit[], target: SlotAssignment, label: string, silhouette: string,
  hint: string, unit?: CarryUnit, storage?: Item, key: string = target): EquipmentSlot {
  const replace: SlotReplacement | undefined = storage ? { id: storage.id, storage: true }
    : unit ? { id: unit.item.id, index: unit.index } : undefined;
  return {
    key, label, hint, silhouette,
    target: { kind: "gear", target, replace }, item: storage ?? unit?.item,
    name: unit ? unitLabel(unit, units) : storage?.name,
  };
}

export function equipmentSections(card: HunterCard): Section[] {
  const units = carryingUnits(card);
  const carrying: EquipmentSlot[] = [];
  const containers: Section[] = [];
  for (const [location, label, image, hint] of body) {
    const id = card.equippedStorageIds?.find(entry => STORAGE_BY_ITEM_ID[entry]?.gives.location === location);
    const storage = id ? itemFor(card, id) : undefined;
    const contents = units.filter(unit => unit.assignment === location);
    const twoHands = location === "hand" && !storage && contents[0]?.item.carry === "Significant";
    carrying.push(gearSlot(units, location, twoHands ? "Hand 1" : label, image, hint, contents[0], storage));
    if (twoHands) carrying.push(gearSlot(units, location, "Hand 2", image, hint, contents[1], undefined, "hand-2"));
    if (!storage) continue;
    const { count, only } = STORAGE_BY_ITEM_ID[storage.id].gives;
    const restriction = only ? "Fits " + only.map(entry => itemFor(card, entry)?.name).join(" or ") + "." : "Holds one significant item.";
    const slots = Array.from({ length: count }, (_, index) => {
      const target = `storage:${storage.id}:${index + 1}` as const;
      return {
        ...gearSlot(units, target, "Slot " + (index + 1), "Satchel", restriction, units.find(unit => unit.assignment === target)),
        container: storage.name,
      };
    });
    containers.push({ storageId: storage.id, title: storage.name, status: slots.filter(slot => slot.item).length + " / " + count, slots });
  }
  return [...armorSlots(card), { title: "Carrying", slots: carrying }, ...containers];
}

export function findSlot(slots: EquipmentSlot[], entry?: string) {
  if (entry?.startsWith("worn:")) return slots.find(slot => slot.item?.id === entry.slice(5)) ?? slots[0];
  const key = entry === "Carrying" ? "hand" : entry === "Add-ons" ? "addon-0" : entry;
  return slots.find(slot => slot.key === key) ?? slots[0];
}
