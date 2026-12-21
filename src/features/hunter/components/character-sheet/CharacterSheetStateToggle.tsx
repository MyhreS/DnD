import { useId } from "react";
import type { HunterCard } from "@/types";
import { resourceExplanation, type ResourceKey } from "../../lib/resourceExplanations";
import { ExplainValue } from "./CharacterSheetExplain";

/** A held/not-held battle state: the name opens what it is, the box toggles it. */
export function CharacterSheetStateToggle({ card, resource, name, checked, disabled, onChange }: {
  card: HunterCard;
  resource: ResourceKey;
  name: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return <div className="character-sheet-state-toggle">
    <input id={id} data-haptic type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
    <ExplainValue breakdown={resourceExplanation(card, resource)}>{name}</ExplainValue>
    <label htmlFor={id}>held</label>
  </div>;
}
