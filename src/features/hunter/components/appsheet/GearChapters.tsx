import { BLOODVIAL_PURITY_BY_ID } from "@/data/bloodvial";
import { studdedAddonIdsOf, wornArmorWeight } from "@/lib/character";
import { armorFor } from "@/lib/customItems";
import { computeSlots, SLOT_LOCATION_LABEL } from "@/lib/slots";
import { resolveUnassignedInventory, wornEquipment } from "../../lib/inventoryPlacement";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { weaponTag } from "../../lib/weaponTrainingList";
import { CarryLoadPanel } from "./CarryLoad";
import { WeaponMark } from "./WeaponMark";
import { CatalogCategoryIcon } from "./CatalogIcons";
import { HunterInsignia } from "./HunterInsignia";
import { ItemEngraving } from "./ItemEngraving";
import { SheetLink, type OpenSheet } from "./SheetNav";
import { SheetSpread } from "./SheetSpread";
import { lineId } from "./inventoryLines";

export function PackChapter({ open }: { open: OpenSheet }) {
  const { card, result, readOnly } = useCharacterAutomation();
  const items = resolveUnassignedInventory(card);
  const slots = computeSlots(card);
  const loose = slots.unstowed.reduce((count, entry) => count + entry.count, 0);
  return <SheetSpread labels={["Inventory", "Load"]} left={<>
    <h2 className="leaf-title">Pack</h2>
    <div className="leaf-list chapter-gear">
      {items.map(({ item, qty, purity }) => {
        const id = lineId(item.id, purity);
        const title = item.name + (purity ? " · " + BLOODVIAL_PURITY_BY_ID[purity].name : "");
        const weapon = item.category === "Weapon" ? weaponTag(card, item.id) : null;
        return <button key={id} type="button" onClick={() => open("inventory", id)}>
          <ItemEngraving name={item.name} category={item.category} purity={purity} />
          <span>{title}<small>{weapon?.kind ?? item.category} · {Math.round(item.weightLb * qty * 10) / 10} lb
            {weapon && <> · <WeaponMark proficient={weapon.proficient} mastery={weapon.mastery} /></>}</small></span>
          <strong>× {qty}</strong>
        </button>;
      })}
      {!items.length && <p>No loose items in your pack.</p>}
    </div>
    <SheetLink open={open} page="inventory" label={readOnly ? "View inventory" : "Manage inventory"} icon="inventory" />
  </>} right={<>
    <h2 className="leaf-title">Load &amp; coin</h2>
    <CarryLoadPanel />
    <div className="ledger-grid">
      <button className="ledger-number" type="button" onClick={() => open("inventory")}>
        <CatalogCategoryIcon category="Coins" /><b>{card.coins ?? 0}</b><span>Gold</span>
      </button>
      <button className="ledger-number" type="button" onClick={() => open("speed")}>
        <HunterInsignia name="speed" /><b>{result.fields.speed}</b><span>Speed with this load</span>
      </button>
    </div>
    <div className="leaf-list ledger-list">
      <h3>Carrying slots</h3>
      <dl className="chapter-facts">
        {slots.rows.map(row => <div key={row.key}>
          <dt>{SLOT_LOCATION_LABEL[row.location]} · {row.kind}
            {row.items.length > 0 && <small>{row.items.join(", ")}</small>}
            {row.note && <small>{row.note}</small>}
          </dt><dd>{row.used} / {row.capacity}</dd>
        </div>)}
      </dl>
      <p>{loose ? `${loose} ${loose === 1 ? "item has" : "items have"} no assigned slot.` : "All required slots assigned."}</p>
    </div>
    <SheetLink open={open} page="equipment" entry="Carrying" label="Carrying gear" icon="armor" />
  </>} />;
}

export function ArmorChapter({ open }: { open: OpenSheet }) {
  const { card, result, readOnly } = useCharacterAutomation();
  const studded = studdedAddonIdsOf(card);
  const armor = [card.mainArmorId, ...(card.addonArmorIds ?? [])].flatMap(id => id ? armorFor(card, id) ?? [] : []);
  const equipment = wornEquipment(card).filter(line => !armor.some(piece => piece.id === line.item.id));
  const carried = computeSlots(card).rows.filter(row => row.used > 0);
  return <SheetSpread labels={["Armor", "Equipment"]} left={<>
    <h2 className="leaf-title">Armor</h2>
    <div className="ledger-grid">
      <button className="ledger-number" type="button" onClick={() => open("ac")}>
        <HunterInsignia name="ac" /><b>{result.fields.ac}</b><span>Armor class</span>
      </button>
      <button className="ledger-number" type="button" onClick={() => open("equipment")}>
        <b>{wornArmorWeight(card)} lb</b><span>Worn</span>
      </button>
    </div>
    <div className="leaf-list chapter-gear">
      {armor.map(item => <button key={item.id} type="button"
        onClick={() => open("equipment", "worn:" + item.id)}>
        <ItemEngraving name={item.name} category="Armor" />
        <span>{item.name}<small>{item.ac} · {item.weightLb + (studded.includes(item.id) ? 5 : 0)} lb{studded.includes(item.id) && " · Studded"}</small></span>
        <span aria-hidden="true">›</span>
      </button>)}
      {!armor.length && <p>No armor equipped.</p>}
    </div>
    <SheetLink open={open} page="equipment" label={readOnly ? "View armor" : "Manage armor"} icon="armor" />
  </>} right={<>
    <h2 className="leaf-title">Equipment</h2>
    <div className="leaf-list chapter-gear">
      {equipment.map(({ item, label }) => <button type="button" key={item.id}
        onClick={() => open("equipment", "worn:" + item.id)}>
        <ItemEngraving name={item.name} category={item.category} />
        <span>{item.name}<small>{label}</small></span><span aria-hidden="true">›</span>
      </button>)}
      {!equipment.length && <p>No extra layers or storage worn.</p>}
      <h3>Carrying</h3>
      {carried.map(row => <button type="button" key={row.key} onClick={() => open("equipment", row.location)}>
        <CatalogCategoryIcon category="Gear" />
        <span>{SLOT_LOCATION_LABEL[row.location]}<small>{row.items.join(", ")}</small></span>
        <span aria-hidden="true">›</span>
      </button>)}
      {!carried.length && <p>No items assigned to carrying slots.</p>}
    </div>
    <SheetLink open={open} page="equipment" label="Equipment" icon="armor" accessibleName="Open equipment slots" />
  </>} />;
}
