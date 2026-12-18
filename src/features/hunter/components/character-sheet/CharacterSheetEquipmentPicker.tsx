import { useCallback, useState, type ReactNode } from "react";
import { SlotGlyph } from "./CharacterSheetEquipmentSocket";
import { PickerContext, type EquipmentPickerOption, type EquipmentPickerRequest } from "./characterSheetEquipmentPickerContext";
import { useCharacterSheetPageNavigation } from "./characterSheetPageNavigation";
import { CharacterSheetUniquePickerForm } from "./CharacterSheetUniquePickerForm";

function Picker({ request, close }: { request: EquipmentPickerRequest; close: () => void }) {
  const tabs = [
    ...(request.inventory ? ["inventory" as const] : []),
    ...(request.catalogue ? ["catalogue" as const] : []),
    ...(request.unique ? ["unique" as const] : []),
  ];
  const alternative = (option: EquipmentPickerOption) => option.id !== request.current?.id;
  const inventory = request.inventory?.filter(alternative);
  const catalogue = request.catalogue?.filter(alternative);
  const firstUsefulTab = inventory?.length
    ? "inventory"
    : catalogue?.length ? "catalogue" : request.unique ? "unique" : tabs[0] ?? "inventory";
  const [tab, setTab] = useState<(typeof tabs)[number]>(firstUsefulTab);
  const [search, setSearch] = useState("");
  const options = tab === "inventory" ? inventory : catalogue;
  const visible = options?.filter(option => (option.name + " " + (option.detail ?? "")).toLowerCase().includes(search.trim().toLowerCase())) ?? [];

  function choose(option: EquipmentPickerOption) {
    option.onChoose();
    close();
  }

  return <section className="character-sheet-slot-picker" aria-label={request.title}>
      {request.hint && <p className="character-sheet-slot-picker-hint">{request.hint}</p>}
      {request.current && <div className="character-sheet-slot-current"><span><small>Equipped</small><strong>{request.current.name}</strong>{request.current.detail && <em>{request.current.detail}</em>}</span>{request.onRemove && <button type="button" className="sheet-secondary" onClick={() => { request.onRemove?.(); close(); }}>Remove</button>}</div>}
      <nav className="sheet-filters character-sheet-slot-picker-tabs" aria-label="Item source">{tabs.map((entry) => <button type="button" aria-pressed={tab === entry} key={entry} onClick={() => { setTab(entry); setSearch(""); }}>{entry === "catalogue" ? "Game catalogue" : entry}</button>)}</nav>
      {(tabs.length > 0) && <div className="character-sheet-slot-picker-body" data-unique={tab === "unique" || undefined}>
        {tab !== "unique" && <>
          {(options?.length ?? 0) > 6 && <input className="character-sheet-slot-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search equipment" placeholder="Search by name or details" />}
          {visible.length > 0 && <div className="character-sheet-slot-option-list">
            {visible.map(option => <button type="button" key={option.id} onClick={() => choose(option)}>
              <SlotGlyph kind={option.kind} name={option.name} />
              <span><strong>{option.name}</strong>{option.detail && <small>{option.detail}</small>}</span>
              <b>{request.current ? "Replace" : "Add"}</b>
            </button>)}
          </div>}
          {!visible.length && <p className="character-sheet-slot-empty">No matching items in this source.</p>}
        </>}
        {tab === "unique" && request.unique && <CharacterSheetUniquePickerForm config={request.unique} onDone={close} />}
      </div>}
    </section>;
}

export function CharacterSheetEquipmentPickerProvider({ children }: { children: ReactNode }) {
  const navigation = useCharacterSheetPageNavigation();
  const closePicker = navigation.popPage;
  const openPicker = useCallback((request: EquipmentPickerRequest) => {
    navigation.pushPage({
      id: `equipment-picker-${request.title}-${request.current?.id ?? "empty"}`,
      title: request.title,
      eyebrow: "Choose equipment",
      content: <Picker request={request} close={closePicker} />,
    });
  }, [closePicker, navigation]);
  return <PickerContext.Provider value={{ openPicker, closePicker }}>{children}</PickerContext.Provider>;
}
