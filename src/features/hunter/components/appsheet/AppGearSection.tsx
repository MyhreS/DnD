import { useState } from "react";
import { weaponProficienciesOf } from "@/lib/character";
import type { ItemCategory } from "@/types";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { useCharacterSheetPageNavigation } from "../character-sheet/characterSheetPageNavigation";
import { InventoryCard } from "./InventoryCard";
import { CatalogCategoryIcon } from "./CatalogIcons";
import { ItemEngraving } from "./ItemEngraving";
import { inventoryLines, type InventoryLine } from "./inventoryLines";
import { InventoryAddPageMenu } from "./InventoryAddPages";
import { PackStatus, Purse } from "./PackStatus";
import type { AppSheetModel } from "./appSheetShared";
import "./pack.css";

const groups: Array<[ItemCategory | "Worn", string]> = [
  ["Weapon", "Weapons"], ["Ammunition", "Ammunition"], ["Armor", "Armor"],
  ["Consumable", "Consumables"], ["Tool", "Tools"], ["Gear", "Gear"], ["Valuable", "Valuables"],
  ["Worn", "Worn"],
];

const filters = ["All", "Carried", "Worn", "Unassigned"] as const;
type Filter = typeof filters[number];

function matchesLocation(line: InventoryLine, filter: Filter) {
  if (filter === "Unassigned") return !!line.unassigned;
  if (filter === "Worn") return !!line.worn;
  if (filter === "Carried") return !line.worn;
  return true;
}

function countCopies(lines: InventoryLine[], filter: Filter) {
  return lines.reduce((sum, line) => sum + (filter === "Unassigned" ? line.unassigned ?? 0 : line.qty), 0);
}

export function AppGearSection({ model }: { model: AppSheetModel }) {
  const { card } = useCharacterAutomation();
  const { pushPage } = useCharacterSheetPageNavigation();
  const { lines, loose } = inventoryLines(card);
  const [filter, setFilter] = useState<Filter>("All");
  const [search, setSearch] = useState("");
  const words = search.toLowerCase().trim().split(/\s+/);
  const shown = lines.filter(line => {
    if (!matchesLocation(line, filter)) return false;
    const text = [line.title, line.item.category, ...line.where, line.item.carry].join(" ").toLowerCase();
    return words.every(word => text.includes(word));
  });
  return <section className="pack-ledger" aria-label="Gear & carrying">
    <div className="pack-index">
      <PackStatus />
      <div className="pack-locations" role="group" aria-label="Item location">
        {filters.map(label => <button type="button" key={label} aria-label={label}
          aria-pressed={filter === label} onClick={() => setFilter(label)}>
          {label === "All" ? <CatalogCategoryIcon category="All" /> :
            <ItemEngraving name={label === "Carried" ? "Backpack" : label === "Worn" ? "Armor" : "Sack"} category="Gear" />}
          <span>{label}</span>
          <strong>{countCopies(lines.filter(line => matchesLocation(line, label)), label)}</strong>
        </button>)}
      </div>
      <Purse model={model} />
    </div>
    <div className="pack-tools">
      <label className="catalog-search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
        <input type="search" aria-label="Search inventory" placeholder="Find item or slot" value={search}
          onChange={event => setSearch(event.currentTarget.value)} />
      </label>
      {!model.readOnly && <button type="button" className="sheet-primary" data-testid="appsheet-inventory-add"
        onClick={() => pushPage({
          id: "inventory-add", title: "Add to inventory", content: <InventoryAddPageMenu />,
        })}>
        <span aria-hidden="true">＋</span> Add
      </button>}
    </div>
    <div className="inventory-groups" key={filter + ":" + search} data-testid="appsheet-inventory"
      tabIndex={0} aria-label="Inventory items" role="region">
      {filter === "Unassigned" && shown.length > 0 && !model.readOnly &&
        <p className="pack-placement-tip">Open an item to choose where to carry it.</p>}
      {groups.map(([key, title]) => {
        const entries = shown.filter(line => (line.worn ? "Worn" : line.item.category) === key);
        return entries.length > 0 && <section key={key} className="inventory-group" aria-label={title}>
          <h3>{title}<small>{countCopies(entries, filter)}</small></h3>
          {key === "Weapon" && <p className="inventory-training" data-testid="inventory-weapon-training">Proficient with <b>{weaponProficienciesOf(card) || "choose a class"}</b></p>}
          {entries.map(line => <InventoryCard key={line.id} line={line} />)}
        </section>;
      })}
      {!shown.length && <p role="status" className="sheet-empty">{!lines.length ? "Your inventory is empty."
        : filter === "Unassigned" && !loose ? "Everything that needs a slot has one." : "No items match this search or location."}</p>}
    </div>
  </section>;
}
