import { useMemo, useState } from "react";
import { STORAGE_BY_ITEM_ID } from "@/data/storage";
import { armorFor } from "@/lib/customItems";
import type { EquipmentChange } from "../../lib/equipmentChanges";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { useCharacterSheetPageNavigation } from "./characterSheetPageNavigation";
import { CharacterSheetUniquePickerForm } from "./CharacterSheetUniquePickerForm";
import { EquipmentCompare } from "./EquipmentCompare";
import { EquipmentMark } from "./EquipmentMark";
import { equipmentChoices, uniqueConfig, type EquipmentChoice } from "./equipmentChoices";
import type { EquipmentSlot } from "./equipmentSlots";

function Option({ choice, selected, onSelect }: { choice: EquipmentChoice; selected: boolean; onSelect: () => void }) {
  const { card } = useCharacterAutomation();
  const { item, name } = choice;
  const piece = armorFor(card, item.id);
  const storage = STORAGE_BY_ITEM_ID[item.id];
  const stat = piece && piece.category !== "Extra" ? piece.ac
    : storage ? storage.gives.count + (storage.gives.count === 1 ? " slot" : " slots") : "";
  return <button type="button" className="loadout-item" data-haptic="light" aria-pressed={selected} onClick={onSelect}>
    <EquipmentMark item={item} />
    <span>{name}<small>{[stat || (!piece && item.category), item.weightLb + " lb"].filter(Boolean).join(" · ")}</small></span>
    <i aria-hidden="true" />
  </button>;
}

export function EquipmentBrowser({ slot, onApplied, openStorage, firstItem, standalone = false }: {
  slot: EquipmentSlot;
  onApplied: (change: EquipmentChange) => void;
  openStorage: (id: string) => void;
  standalone?: boolean;
  firstItem?: string;
}) {
  const navigation = useCharacterSheetPageNavigation();
  const { card, equip, readOnly } = useCharacterAutomation();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const options = useMemo(() => equipmentChoices(card, slot, readOnly), [card, slot, readOnly]);
  const config = uniqueConfig(card, slot);
  const term = query.trim().toLowerCase();
  const filtered = options.filter(choice => !term || [choice.name, choice.item.category, choice.source, choice.item.carry]
    .some(label => label.toLowerCase().includes(term)));
  const current = filtered.find(choice => selected ? choice.key === selected : choice.item.id === firstItem)
    ?? filtered[0]
    ?? options.find(choice => choice.source === "Equipped");
  const searchable = options.length > 7;
  function reset() {
    setSelected("");
    setQuery("");
  }
  function apply(change: EquipmentChange) {
    equip(change);
    reset();
    onApplied(change);
  }

  return <>
    {!readOnly && <section className="loadout-list" aria-label="Compatible gear">
      <header>
        {!standalone && <h3>{slot.container && slot.container + " · "}{slot.label}</h3>}
        {searchable ? <input type="search" aria-label="Find compatible gear" placeholder="Find compatible gear"
          value={query} onChange={event => setQuery(event.target.value)} />
          : <p>{slot.hint}</p>}
      </header>
      <div className="loadout-options" key={term}>
        {filtered.map((choice, index) => <div key={choice.key}>
          {choice.source !== filtered[index - 1]?.source && <h4>{choice.source}</h4>}
          <Option choice={choice} selected={choice.key === current?.key} onSelect={() => setSelected(choice.key)} />
        </div>)}
        {!filtered.length && <p>{term ? "No matching items." : "No compatible items in your pack or the catalogue."}</p>}
      </div>
      {config && <button type="button" className="loadout-create" onClick={() => {
        reset();
        navigation.pushPage({
          id: "unique-" + slot.key, title: "Create unique item",
          content: <CharacterSheetUniquePickerForm config={config} onDone={firstItem ? navigation.returnToRoot : navigation.popPage} />,
        });
      }}><span aria-hidden="true">＋</span> Create unique item</button>}
    </section>}
    <EquipmentCompare slot={slot} choice={current} apply={apply} openStorage={openStorage} />
  </>;
}
