import { useState } from "react";
import type { ItemCategory } from "@/types";
import { breakdownFor } from "../../lib/calculationBreakdowns";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { useCharacterSheetPageNavigation } from "../character-sheet/characterSheetPageNavigation";
import { ExplainValue } from "../character-sheet/CharacterSheetExplain";
import { InventoryCard } from "./InventoryCard";
import { CatalogCategoryIcon } from "./CatalogIcons";
import { inventoryLines } from "./inventoryLines";
import { InventoryAddPageMenu } from "./InventoryAddPages";
import { NumericStepper, type AppSheetModel } from "./appSheetShared";

const groups: Array<[ItemCategory | "Worn", string]> = [
  ["Weapon", "Weapons"], ["Ammunition", "Ammunition"], ["Armor", "Armor"],
  ["Consumable", "Consumables"], ["Tool", "Tools"], ["Gear", "Gear"], ["Valuable", "Valuables"],
  ["Worn", "Worn"],
];

export function AppGearSection({ model }: { model: AppSheetModel }) {
  const { card, result } = useCharacterAutomation();
  const { pushPage } = useCharacterSheetPageNavigation();
  const { lines, loose } = inventoryLines(card);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const words = search.toLowerCase().trim().split(/\s+/);
  const shown = lines.filter(line => {
    if (filter === "Worn" && !line.worn || filter === "Carried" && line.worn) return false;
    const text = [line.title, line.item.category, ...line.where, line.item.carry].join(" ").toLowerCase();
    return words.every(word => text.includes(word));
  });
  return <section className="pack-ledger" aria-label="Gear & carrying">
    <div className="pack-totals">
      <div><span>Carried weight</span><strong>
        <ExplainValue breakdown={breakdownFor(card, "weight")}>{result.fields.weight}</ExplainValue>
      </strong></div>
      <div><span>Load</span><strong>
        <ExplainValue breakdown={breakdownFor(card, "weightCondition")}>{result.fields.weightCondition}</ExplainValue>
      </strong></div>
      <div><span>Unassigned</span><strong>{loose}</strong></div>
    </div>

    <div className="pack-tools">
      <label className="catalog-search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
        <input type="search" aria-label="Search inventory" placeholder="Find an item or slot" value={search}
          onChange={event => setSearch(event.currentTarget.value)} />
      </label>
      {!model.readOnly && <button type="button" className="sheet-primary" data-testid="appsheet-inventory-add"
        onClick={() => pushPage({ id: "inventory-add", title: "Add to inventory", content: <InventoryAddPageMenu /> })}>
        <span aria-hidden="true">＋</span> Add
      </button>}
      <div className="sheet-filters" role="group" aria-label="Item location">
        {["All", "Carried", "Worn"].map(label => <button type="button" key={label}
          aria-pressed={filter === label} onClick={() => setFilter(label)}>{label}</button>)}
      </div>
    </div>
    <div className="inventory-groups" data-testid="appsheet-inventory" tabIndex={0} aria-label="Inventory items" role="region">
      {groups.map(([key, title]) => {
        const entries = shown.filter(line => (line.worn ? "Worn" : line.item.category) === key);
        return entries.length > 0 && <section key={key} className="inventory-group" aria-label={title}>
          <h3>{title}<small>{entries.length}</small></h3>
          {entries.map(line => <InventoryCard key={line.id} line={line} />)}
        </section>;
      })}
      {!shown.length && <p role="status" className="sheet-empty">{lines.length ? "No items match this search or location." : "Your inventory is empty."}</p>}
    </div>

    <div className="inventory-gold-card">
      <CatalogCategoryIcon category="Coins" />
      <span><b>Gold pieces</b><small>Coins take no carrying slot.</small></span>
      <NumericStepper value={card.coins ?? 0} label="gold pieces" disabled={model.readOnly}
        onChange={coins => model.setFields({ coins: String(coins) }, { coins })} />
    </div>
  </section>;
}
