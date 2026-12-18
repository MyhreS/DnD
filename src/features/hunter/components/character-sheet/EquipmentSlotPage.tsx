import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { useCharacterSheetPageNavigation, type CharacterSheetPageSpec } from "./characterSheetPageNavigation";
import { EquipmentBrowser } from "./EquipmentBrowser";
import { EquipmentMark } from "./EquipmentMark";
import { equipmentSections, type EquipmentSlot } from "./equipmentSlots";

type PageForSlot = (slot: EquipmentSlot) => CharacterSheetPageSpec;

function Contents({ id, pageFor }: { id: string; pageFor: PageForSlot }) {
  const { card, readOnly } = useCharacterAutomation();
  const navigation = useCharacterSheetPageNavigation();
  const group = equipmentSections(card).find(entry => entry.storageId === id);
  if (!group) return <p>This container is no longer worn.</p>;
  return <section className="loadout-contents">
    <h3>{group.status} filled</h3>
    <p>{group.slots[0].hint}</p>
    {group.slots.map(slot => <button key={slot.key} type="button" disabled={readOnly && !slot.item}
      className="loadout-item" onClick={() => navigation.pushPage(pageFor(slot))}>
      <EquipmentMark item={slot.item} fallback={slot.silhouette} />
      <span>{slot.name ?? "Empty"}<small>{slot.label}</small></span>
      <span aria-hidden="true">{slot.item ? "›" : "+"}</span>
    </button>)}
  </section>;
}

export function EquipmentSlotPage({ pageFor, slotKey, firstItem }: { pageFor: PageForSlot; slotKey: string; firstItem?: string }) {
  const { card, readOnly } = useCharacterAutomation();
  const navigation = useCharacterSheetPageNavigation();
  const slot = equipmentSections(card).flatMap(group => group.slots).find(entry => entry.key === slotKey);
  if (!slot) return <p>This slot is no longer equipped.</p>;
  return <div className="loadout-standalone" data-inspect={readOnly}>
    <EquipmentBrowser standalone slot={slot} firstItem={firstItem} onApplied={firstItem ? navigation.returnToRoot : navigation.popPage}
      openStorage={id => navigation.pushPage({
        id: "contents-" + id, title: slot.name ?? "Contents", content: <Contents id={id} pageFor={pageFor} />,
      })} />
  </div>;
}
