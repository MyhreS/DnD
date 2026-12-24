import type { Dispatch, SetStateAction } from "react";
import type { CarrySignificance } from "@/types";
import { SheetChoices } from "../character-sheet/SheetChoices";
import { DecisionField } from "./appSheetShared";

export interface FoundItemDraft {
  name: string;
  category: "Weapon" | "Gear";
  carry: CarrySignificance;
  weightLb: number;
  note: string;
  attackBonus: string;
  damage: string;
  weaponNotes: string;
}

export function UniqueItemForm({
  found,
  setFound,
  onCancel,
  onAdd,
}: {
  found: FoundItemDraft;
  setFound: Dispatch<SetStateAction<FoundItemDraft>>;
  onCancel: () => void;
  onAdd: () => void;
}) {
  return (
    <form onSubmit={(event) => { event.preventDefault(); if (found.name.trim()) onAdd(); }}>
      <p className="appsheet-form-intro">Use the weight and rules your GM gave you.</p>
      <div className="appsheet-form-grid">
        <DecisionField label="Unique item name"><input required data-dialog-autofocus value={found.name} onChange={(event) => setFound({ ...found, name: event.target.value })} /></DecisionField>
        <SheetChoices compact label="Type" value={found.category} onChange={category => setFound({ ...found, category })}
          options={([{ value: "Gear", label: "Gear" }, { value: "Weapon", label: "Weapon" }] as const)} />
        <SheetChoices compact label="Carrying category" value={found.carry} onChange={carry => setFound({ ...found, carry })}
          options={([{ value: "Insignificant", label: "Insignificant" }, { value: "Significant", label: "Significant" }, { value: "Oversized", label: "Oversized" }] as const)} />
        <DecisionField label="Weight (lb)"><input type="number" min="0" step="0.1" required value={found.weightLb} onChange={(event) => setFound({ ...found, weightLb: Number(event.target.value) })} /></DecisionField>
      </div>
      {found.category === "Weapon" && <div className="appsheet-form-grid">
        <DecisionField label="Attack bonus"><input value={found.attackBonus} placeholder="e.g. +5" onChange={(event) => setFound({ ...found, attackBonus: event.target.value })} /></DecisionField>
        <DecisionField label="Damage"><input value={found.damage} placeholder="e.g. 1d8 Piercing" onChange={(event) => setFound({ ...found, damage: event.target.value })} /></DecisionField>
      </div>}
      <DecisionField label={found.category === "Weapon" ? "Properties and special rule" : "Special rule or note"}>
        <textarea value={found.category === "Weapon" ? found.weaponNotes : found.note} onChange={(event) => setFound(found.category === "Weapon" ? { ...found, weaponNotes: event.target.value } : { ...found, note: event.target.value })} />
      </DecisionField>
      <div className="appsheet-form-actions"><button type="button" className="sheet-secondary" onClick={onCancel}>Cancel</button><button type="submit" className="sheet-primary" disabled={!found.name.trim()}>Add to inventory</button></div>
    </form>
  );
}
