import { STORAGE_BY_ITEM_ID } from "@/data/storage";
import { BLOODVIAL_PURITY_BY_ID } from "@/data/bloodvial";
import { maxAddonPieces } from "@/lib/character";
import { armorFor } from "@/lib/customItems";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { useCharacterSheetPageNavigation } from "../character-sheet/characterSheetPageNavigation";
import { AppBloodvialPurity } from "./AppBloodvialPurity";
import { NumericStepper } from "./appSheetShared";
import { inventoryDetails } from "./inventoryPages";
import { ItemEngraving } from "./ItemEngraving";
import type { InventoryLine } from "./inventoryLines";

export function InventoryCard({ line }: { line: InventoryLine }) {
  const automation = useCharacterAutomation();
  const navigation = useCharacterSheetPageNavigation();
  const { card, readOnly } = automation;
  const { item, qty, title, purity, worn, where } = line;
  const armor = armorFor(card, item.id);
  const equipped = armor && (card.mainArmorId === item.id || card.addonArmorIds?.includes(item.id)
    || card.extraArmorIds?.includes(item.id));
  const addons = card.addonArmorIds ?? [];
  const full = armor?.category === "Add-on Armor" && !equipped && addons.length >= maxAddonPieces(card.mainArmorId, card.customItems);
  function changeArmor() {
    const id = equipped ? "" : item.id;
    if (armor?.category === "Main Armor") automation.equip({ kind: "main", id });
    if (armor?.category === "Add-on Armor") automation.equip({ kind: "addon", id, index: equipped ? addons.indexOf(item.id) : addons.length });
    if (armor?.category === "Extra" && armor.subcategory) automation.equip({ kind: "extra", subcategory: armor.subcategory, id });
  }
  return <article className="inventory-line">
    <button type="button" className="inventory-open" data-haptic="light"
      aria-label={`${title}: show details`} aria-description={worn ?? [qty + " carried", ...where].join(", ")}
      onClick={() => navigation.pushPage(inventoryDetails(line))}>
      <ItemEngraving name={item.name} category={item.category} purity={purity} />
      <span><b>{title}{readOnly && !worn && <span className="inventory-count"> × {qty}</span>}</b>
        <small>{item.unique && "Unique · "}{item.carry} · {Math.round(item.weightLb * qty * 10) / 10} lb</small>
        {!!where.length && <small className="inventory-place">{where.join(" · ")}</small>}
      </span>
      <span aria-hidden="true">›</span>
    </button>
    {!worn && !readOnly && <NumericStepper value={qty} label={`${title} quantity`}
      onChange={next => automation.changeQty(item.id, next - qty, purity)} />}
    {!readOnly && worn && STORAGE_BY_ITEM_ID[item.id] && <button type="button" className="sheet-secondary"
      onClick={() => automation.equip({ kind: "storage", id: item.id })}>Take off</button>}
    {armor && !worn && (readOnly ? <span>{equipped ? "Equipped" : "Unequipped"}</span>
      : <button type="button" className="sheet-secondary" aria-pressed={!!equipped} disabled={full} onClick={changeArmor}>
        {full ? "Slots full" : equipped ? "Unequip" : "Equip"}<span className="visually-hidden"> {item.name}</span>
      </button>)}
    {purity && <div className="inventory-vials">
      <AppBloodvialPurity purity={purity} readOnly={readOnly} onChange={next => automation.setBloodvialPurity(purity, next)} />
      {!readOnly && <button type="button" className="sheet-secondary" data-haptic="success"
        aria-label={`Spend one Bloodvial · ${BLOODVIAL_PURITY_BY_ID[purity].name}`} onClick={() => automation.spendBloodvial(purity)}>
        Spend 1 <small>Leaves an empty Vial</small>
      </button>}
    </div>}
  </article>;
}
