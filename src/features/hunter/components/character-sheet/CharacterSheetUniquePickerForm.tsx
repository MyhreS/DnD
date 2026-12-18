import { SheetChoices } from "./SheetChoices";
import { useState, type FormEvent } from "react";
import { ITEM_BY_ID } from "@/data/items";
import type { ExtraSubcategory, SlotAssignment } from "@/types";
import type { SlotReplacement } from "../../lib/equipmentChanges";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";

export type UniquePickerConfig =
  | { kind: "armor"; armorCategory: "Main Armor" }
  | { kind: "armor"; armorCategory: "Add-on Armor"; addonIndex: number }
  | { kind: "armor"; armorCategory: "Extra"; armorSubcategory: ExtraSubcategory }
  | { kind: "gear"; target: SlotAssignment; carry: "Significant" | "Oversized" | "Either"; replace?: SlotReplacement; allowedBaseIds?: string[] };

export function CharacterSheetUniquePickerForm({ config, onDone }: { config: UniquePickerConfig; onDone: () => void }) {
  const automation = useCharacterAutomation();
  const [name, setName] = useState("");
  const [weight, setWeight] = useState("0");
  const [note, setNote] = useState("");
  const [ac, setAc] = useState(config.kind === "armor" && config.armorCategory === "Main Armor" ? "10" : "0");
  const [category, setCategory] = useState<"Weapon" | "Gear">("Gear");
  const [carry, setCarry] = useState<"Significant" | "Oversized">(config.kind === "gear" && config.carry === "Oversized" ? "Oversized" : "Significant");
  const [attack, setAttack] = useState("");
  const [damage, setDamage] = useState("");
  const [catalogBaseId, setCatalogBaseId] = useState(config.kind === "gear" ? config.allowedBaseIds?.[0] ?? "" : "");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || automation.readOnly) return;
    if (config.kind === "armor") automation.addCustomArmor({
      name,
      armorCategory: config.armorCategory,
      armorSubcategory: config.armorCategory === "Extra" ? config.armorSubcategory : undefined,
      addonIndex: config.armorCategory === "Add-on Armor" ? config.addonIndex : undefined,
      acValue: Number(ac) || 0,
      weightLb: Number(weight) || 0,
      note,
    });
    else automation.addCustomItem({
      name,
      category,
      carry,
      weightLb: Number(weight) || 0,
      note,
      attackBonus: attack,
      damage,
      weaponNotes: note,
      catalogBaseId: catalogBaseId || undefined,
    }, config.target, config.replace);
    onDone();
  }

  return <form className="character-sheet-slot-unique" onSubmit={submit}>
    <p>Create a one-off item and place it directly in this slot.</p>
    <label><span>Name</span><input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Item name" autoFocus /></label>
    {config.kind === "gear" && !!config.allowedBaseIds?.length && <SheetChoices compact label="Fits as"
      value={catalogBaseId} onChange={setCatalogBaseId} options={config.allowedBaseIds.map(id => ({ value: id, label: ITEM_BY_ID[id]?.name ?? id }))} />}
    <div className="appsheet-form-grid">
      {config.kind === "armor"
        ? config.armorCategory !== "Extra" && <label><span>AC value</span><input type="number" value={ac} onChange={(event) => setAc(event.target.value)} /></label>
        : <>
          <SheetChoices compact label="Type" value={category} onChange={setCategory}
            options={[{ value: "Gear", label: "Gear" }, { value: "Weapon", label: "Weapon" }]} />
          {config.carry === "Either" && <SheetChoices compact label="Carrying size" value={carry} onChange={setCarry}
            options={[{ value: "Significant", label: "Significant" }, { value: "Oversized", label: "Oversized" }]} />}
        </>}
      <label><span>Weight (lb)</span><input type="number" min="0" value={weight} onChange={(event) => setWeight(event.target.value)} /></label>
    </div>
    {config.kind === "gear" && category === "Weapon" && <div className="appsheet-form-grid">
      <label><span>Attack bonus</span><input value={attack} onChange={(event) => setAttack(event.target.value)} placeholder="+5" /></label>
      <label><span>Damage</span><input value={damage} onChange={(event) => setDamage(event.target.value)} placeholder="1d8 slashing" /></label>
    </div>}
    <label><span>Notes</span><textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Rules, qualities or history" /></label>
    <button type="submit" className="sheet-primary" disabled={!name.trim()}>Create & equip</button>
  </form>;
}
