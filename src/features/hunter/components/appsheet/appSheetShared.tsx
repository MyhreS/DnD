import type { ReactNode } from "react";
import type { HunterCard, SheetData } from "@/types";
import { PackAmount } from "./PackAmount";

export interface AppSheetModel {
  card: HunterCard;
  data: SheetData;
  setField: (field: string, value: string | boolean) => void;
  setFields: (fields: SheetData, patch: Partial<HunterCard>) => void;
  readOnly: boolean;
}

export function AppPanel({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return <section className="appsheet-panel">
    <header><h3>{title}</h3>{aside}</header>
    {children}
  </section>;
}

export function DecisionField({ label, children }: { label: string; children: ReactNode }) {
  return <label className="appsheet-decision">
    <span>{label}</span>
    {children}
  </label>;
}

export function ChoiceToggle({ checked, disabled, label, meta, onChange }: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  meta?: string;
  onChange: () => void;
}) {
  return <label className={`appsheet-choice ${checked ? "selected" : ""}`}>
    <input data-haptic type="checkbox" checked={checked} disabled={disabled} onChange={onChange} />
    <span><b>{label}</b>{meta && <small>{meta}</small>}</span>
  </label>;
}

export function PendingNotice({ children }: { children: ReactNode }) {
  return <div className="appsheet-pending"><span aria-hidden="true">!</span><div>{children}</div></div>;
}

export function NumericStepper({ value, onChange, disabled = false, label, min = 0, max, editable }: {
  value: number;
  onChange: (next: number) => void;
  disabled?: boolean;
  label: string;
  min?: number;
  max?: number;
  editable?: "coins" | "quantity";
}) {
  if (disabled) return <output className="sheet-static-value" aria-label={label}>{value}</output>;
  return <div className="appsheet-stepper">
    <button data-haptic type="button" aria-label={`Decrease ${label}`} disabled={value <= min}
      onClick={() => onChange(Math.max(min, value - 1))}>−</button>
    {editable ? <PackAmount value={value} kind={editable} label={label} onChange={onChange} />
      : <output aria-label={label}>{value}</output>}
    <button data-haptic type="button" aria-label={`Increase ${label}`} disabled={max != null && value >= max}
      onClick={() => onChange(value + 1)}>+</button>
  </div>;
}
