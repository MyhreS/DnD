import {
  BLOODVIAL_PURITIES,
  BLOODVIAL_PURITY_BY_ID,
  bloodvialEffectLabel,
  bloodvialFailureLabel,
} from "@/data/bloodvial";
import type { BloodvialPurity } from "@/types";
import { SheetChoices } from "../character-sheet/SheetChoices";

export function AppBloodvialPurity({ purity, readOnly, onChange }: {
  purity: BloodvialPurity;
  readOnly: boolean;
  onChange: (purity: BloodvialPurity) => void;
}) {
  const facts = BLOODVIAL_PURITY_BY_ID[purity];
  return <div data-testid="appsheet-bloodvial-purity">
    {!readOnly && <SheetChoices compact label="Purity of this stack" value={purity} onChange={onChange}
      options={BLOODVIAL_PURITIES.map(entry => ({ value: entry.id, label: entry.name }))} />}
    <strong>{bloodvialEffectLabel(facts)}</strong>
    {facts.choices.map((choice, index) => <small key={index}>{index + 1} — {choice}</small>)}
    <small>{bloodvialFailureLabel(facts)}</small>
    <small>{facts.note}</small>
  </div>;
}
