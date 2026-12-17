import { hunterArt } from "@/world/hunterArt";
import { portraitLook } from "../../lib/papersheet";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";

// Use the same full-length hunter on both equipment diagrams. The diagram
// remains still while the player targets the surrounding gear slots.
export function CharacterSheetFigure() {
  const { card } = useCharacterAutomation();
  const id = portraitLook(card)?.id ?? "warden";
  return <img className="character-sheet-figure" src={hunterArt(id)} alt="" draggable={false} />;
}
