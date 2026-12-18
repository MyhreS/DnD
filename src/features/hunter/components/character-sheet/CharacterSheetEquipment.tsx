import { SheetSections } from "./SheetSections";
import { maxAddonPieces } from "@/lib/character";
import type { AppSheetModel } from "../appsheet/appSheetShared";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { CharacterSheetAddonArmor } from "./CharacterSheetAddonArmor";
import { CharacterSheetArmorDoll } from "./CharacterSheetArmorDoll";
import { CharacterSheetArmorRules } from "./CharacterSheetArmorRules";
import { CharacterSheetCarryingGear } from "./CharacterSheetCarryingGear";
import { CharacterSheetEquipmentPickerProvider } from "./CharacterSheetEquipmentPicker";

export function CharacterSheetEquipment({ model, entry }: { model: AppSheetModel; entry?: string }) {
  return <CharacterSheetEquipmentPickerProvider><EquipmentPage model={model} entry={entry} /></CharacterSheetEquipmentPickerProvider>;
}

function EquipmentPage({ model, entry }: { model: AppSheetModel; entry?: string }) {
  const { card, result } = useCharacterAutomation();
  const addonLimit = maxAddonPieces(card.mainArmorId, card.customItems);
  return <div className="character-sheet-equipment">
    <div className="character-sheet-equipment-summary"><span><small>Armor class</small><strong>{String(result.fields.ac ?? "—")}</strong></span><span><small>Carried weight</small><strong>{String(result.fields.weight ?? "0 lb")}</strong></span><span><small>Load effect</small><strong>{String(result.fields.weightCondition ?? "Unburdened")}</strong></span><span><small>Add-ons</small><strong>{card.addonArmorIds?.length ?? 0}/{addonLimit}</strong></span></div>
    <SheetSections label="Equipment view" initial={entry} sections={{
      Armor: <CharacterSheetArmorDoll model={model} />,
      "Add-ons": <CharacterSheetAddonArmor model={model} />,
      Carrying: <CharacterSheetCarryingGear model={model} />,
      Rules: <CharacterSheetArmorRules />,
    }} />
  </div>;
}
