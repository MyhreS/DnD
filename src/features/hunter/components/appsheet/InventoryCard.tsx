import { BLOODVIAL_PURITY_BY_ID } from "@/data/bloodvial";
import { weaponTag } from "../../lib/weaponTrainingList";
import { WeaponMark } from "./WeaponMark";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { useCharacterSheetPageNavigation } from "../character-sheet/characterSheetPageNavigation";
import { AppBloodvialPurity } from "./AppBloodvialPurity";
import { NumericStepper } from "./appSheetShared";
import { inventoryDetails } from "./inventoryPages";
import { ItemEngraving } from "./ItemEngraving";
import type { InventoryLine } from "./inventoryLines";

export function InventoryCard({ line }: { line: InventoryLine }) {
  const { card, readOnly, changeQty, setBloodvialPurity, spendBloodvial } = useCharacterAutomation();
  const navigation = useCharacterSheetPageNavigation();
  const { item, qty, title, purity, worn, where } = line;
  const weapon = item.category === "Weapon" ? weaponTag(card, item.id) : null;
  return <article className="inventory-line" data-equipped={!!worn}>
    <button type="button" className="inventory-open" data-haptic="light"
      aria-label={`${title}: show details`} aria-description={worn ?? [qty + " carried", ...where].join(", ")}
      onClick={() => navigation.pushPage(inventoryDetails(line))}>
      <ItemEngraving name={item.name} category={item.category} purity={purity} />
      <span><b>{title}{readOnly && !worn && <span className="inventory-count"> × {qty}</span>}</b>
        <small>{item.unique && "Unique · "}{weapon ? weapon.kind : item.carry} · {Math.round(item.weightLb * qty * 10) / 10} lb
          {weapon && <> · <WeaponMark proficient={weapon.proficient} mastery={weapon.mastery} /></>}</small>
        {!!where.length && <small className="inventory-place">{where.join(" · ")}</small>}
      </span>
      <span aria-hidden="true">›</span>
    </button>
    {!worn && !readOnly && <NumericStepper editable="quantity" value={qty} label={`${title} quantity`}
      onChange={next => changeQty(item.id, next - qty, purity)} />}
    {purity && <div className="inventory-vials">
      <AppBloodvialPurity purity={purity} readOnly={readOnly} onChange={next => setBloodvialPurity(purity, next)} />
      {!readOnly && <button type="button" className="sheet-secondary" data-haptic="success"
        aria-label={`Spend one Bloodvial · ${BLOODVIAL_PURITY_BY_ID[purity].name}`} onClick={() => spendBloodvial(purity)}>
        Spend 1 <small>Leaves an empty Vial</small>
      </button>}
    </div>}
  </article>;
}
