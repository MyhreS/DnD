import { useCallback, useMemo, useState } from "react";
import { useCompactEquipment } from "../../hooks/useCompactEquipment";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { useCharacterSheetPageNavigation } from "./characterSheetPageNavigation";
import { CharacterSheetArmorRules } from "./CharacterSheetArmorRules";
import { EquipmentBrowser } from "./EquipmentBrowser";
import { EquipmentMark } from "./EquipmentMark";
import { equipmentPatch, type EquipmentChange } from "../../lib/equipmentChanges";
import { slotPage } from "./equipmentPages";
import { equipmentSections, findSlot, type EquipmentSlot } from "./equipmentSlots";

export function CharacterSheetEquipment({ entry, creating = false }: { entry?: string; creating?: boolean }) {
  const { card, readOnly, result } = useCharacterAutomation();
  const navigation = useCharacterSheetPageNavigation();
  const compact = useCompactEquipment();
  const drillDown = creating || compact;
  const [selected, setSelected] = useState(entry);
  const sections = useMemo(() => equipmentSections(card), [card]);
  const slots = sections.flatMap(group => group.slots);
  const active = findSlot(slots, selected);
  const reveal = useCallback((button: HTMLButtonElement | null) => {
    if (button) button.scrollIntoView({ block: "nearest" });
  }, []);
  function open(slot: EquipmentSlot) {
    setSelected(slot.key);
    if (drillDown) navigation.pushPage(slotPage(slot));
  }
  function followChange(change: EquipmentChange) {
    if (change.kind === "storage") return setSelected("worn:" + change.id);
    // The hands share one pool. Sorting can move a newly placed copy to the other row.
    if (change.kind === "gear" && change.target === "hand" && change.id) {
      const next = { ...card, ...equipmentPatch(card, change) };
      const copy = change.index ?? card.inventory?.find(line => line.itemId === change.id)?.qty ?? 0;
      const filled = equipmentSections(next).flatMap(group => group.slots).find(({ target }) =>
        target.kind === "gear" && target.replace?.id === change.id && !target.replace.storage && target.replace.index === copy);
      return setSelected(filled?.key ?? "hand");
    }
    setSelected(active.key);
  }
  function openStorage(id: string) {
    const matches = slots.filter(slot => slot.key.startsWith("storage:" + id + ":"));
    const first = matches.find(slot => !slot.item) ?? matches[0];
    if (first) open(first);
  }

  return <div className="loadout" data-overview={drillDown} data-inspect={readOnly}>
    <div className="loadout-rack">
      <div className="loadout-slots">
        {sections.map(group => <section key={group.title} aria-label={group.title}>
          <h3>{group.title}{group.status && <span>{group.status}</span>}</h3>
          <div className="loadout-grid">
            {group.slots.map(slot => {
              const picked = active.key === slot.key;
              const title = slot.name ?? slot.item?.name;
              const storage = slot.item && sections.find(section => section.storageId === slot.item?.id);
              return <button type="button" key={slot.key} data-slot={slot.key} data-haptic="light"
                aria-label={slot.label + " slot, " + (title ?? "empty") + (slot.studded ? ", studded" : "")}
                ref={picked && selected ? reveal : undefined}
                disabled={readOnly && !slot.item} aria-pressed={drillDown ? undefined : picked}
                className={slot.item ? "is-filled" : "is-vacant"} onClick={() => open(slot)}>
                <EquipmentMark item={slot.item} fallback={slot.silhouette} />
                <span><small>{slot.label}</small>
                  {title && <b>{title}</b>}
                  {slot.key === "hand" && !title && <i className="loadout-space">Two items or one oversized</i>}
                  {storage && <i className="loadout-space">{storage.status} filled</i>}
                  {slot.studded && <i>Studded</i>}
                </span>
                {!title && !readOnly && <span className="loadout-add" aria-hidden="true">+</span>}
              </button>;
            })}
          </div>
        </section>)}
      </div>
      <footer>
        {drillDown && <span>AC {result.fields.ac} · {result.fields.weight} · {result.fields.weightCondition}</span>}
        <button type="button" onClick={() => navigation.pushPage({
          id: "armor-rules", title: "Armor rules", content: <CharacterSheetArmorRules />,
        })}>Armor rules <span aria-hidden="true">›</span></button>
      </footer>
    </div>
    {!drillDown && <EquipmentBrowser key={active.key} slot={active} openStorage={openStorage}
      onApplied={followChange} />}
  </div>;
}
