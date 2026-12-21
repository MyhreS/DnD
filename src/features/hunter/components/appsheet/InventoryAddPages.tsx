import { CatalogCategoryIcon } from "./CatalogIcons";
import { useMemo, useState } from "react";
import { ITEMS } from "@/data/items";
import type { BloodvialPurity } from "@/types";
import { useCharacterSheetPageNavigation } from "../character-sheet/characterSheetPageNavigation";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { UniqueItemForm, type FoundItemDraft } from "./InventoryAddForms";
import { CatalogBrowser } from "./CatalogBrowser";
import { carryLoad, headroomSentence, loadAfter, loadSentence } from "../../lib/carryLoad";

const EMPTY_ITEM: FoundItemDraft = {
  name: "",
  category: "Gear",
  carry: "Significant",
  weightLb: 0,
  note: "",
  attackBonus: "",
  damage: "",
  weaponNotes: "",
};

function CatalogInventoryPage() {
  const automation = useCharacterAutomation();
  const navigation = useCharacterSheetPageNavigation();
  const catalog = useMemo(() => ITEMS.filter((item) => item.category !== "Armor"), []);
  const load = carryLoad(automation.card);

  return <div className="appsheet-add-form character-sheet-inventory-add-page">
    <CatalogBrowser
      catalog={catalog}
      header={<p className="catalog-load" data-testid="catalog-load">{loadSentence(load)}. {headroomSentence(load)}</p>}
      weightNote={(weightLb) => {
        const after = loadAfter(load, weightLb);
        return after.changes ? { text: `Would put you at ${after.weight} lb → ${after.label}`, worse: after.worse } : null;
      }}
      onAdd={(value) => {
        // "blood-vial:stirred" adds a Bloodvial of that purity.
        const [itemId, purity] = value.split(":") as [string, BloodvialPurity | undefined];
        automation.changeQty(itemId, 1, purity);
        navigation.returnToRoot();
      }}
    />
  </div>;
}

function UniqueInventoryPage() {
  const automation = useCharacterAutomation();
  const navigation = useCharacterSheetPageNavigation();
  const [found, setFound] = useState<FoundItemDraft>(EMPTY_ITEM);

  return <div className="appsheet-add-form character-sheet-inventory-add-page">
    <UniqueItemForm
      found={found}
      setFound={setFound}
      onCancel={navigation.popPage}
      onAdd={() => {
        automation.addCustomItem(found);
        navigation.returnToRoot();
      }}
    />
  </div>;
}

export function InventoryAddPageMenu() {
  const navigation = useCharacterSheetPageNavigation();
  return <div className="appsheet-add-choices character-sheet-inventory-add-menu">
    <button type="button" aria-label="Add from game catalogue" onClick={() => navigation.pushPage({
      id: "inventory-add-catalogue",
      title: "Game catalogue",
      eyebrow: "Add to inventory",
      content: <CatalogInventoryPage />,
    })}>
      <CatalogCategoryIcon category="All" /><b>Add from game catalogue</b><span>Choose an established weapon, tool, or piece of gear.</span>
    </button>
    <button type="button" aria-label="Record a unique item" onClick={() => navigation.pushPage({
      id: "inventory-add-unique",
      title: "Unique item",
      eyebrow: "Add to inventory",
      content: <UniqueInventoryPage />,
    })}>
      <CatalogCategoryIcon category="Valuable" /><b>Record a unique item</b><span>Add a weapon or gear item found outside the game catalogue.</span>
    </button>
  </div>;
}
