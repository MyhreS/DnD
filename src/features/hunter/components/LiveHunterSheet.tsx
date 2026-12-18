import { useRef, useState } from "react";
import { useMatch } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/authStore";
import { usePlayerStore } from "../store/playerStore";
import type { HunterCard } from "@/types";
import { usePaperSheetAutosave } from "../hooks/usePaperSheetAutosave";
import type { CharacterSheetPanel } from "./character-sheet/CharacterSheetHome";
import { AppCharacterSheet } from "./appsheet/AppCharacterSheet";
import { CompactSheet } from "./appsheet/compactSheet";
import "./appsheet/live-hunter.css";

/** The lobby is also used on routes where no hunter has been selected. */
export function SelectedHunterSheet({ characterId }: { characterId?: string }) {
  const playingHunter = useMatch("/play/hunter/games");
  const uid = useAuthStore((s) => s.user?.uid);
  const card = usePlayerStore((s) => characterId ? s.characters.find(c => c.id === characterId) : s.card);
  if (!playingHunter || !uid || !card || card.ownerUid !== uid || card.sheetAutomation?.setupComplete === false) return null;
  return <LiveHunterSheet key={card.id} card={card} />;
}

/** The editor stays mounted when the current campaign list updates. */
function LiveHunterSheet({ card }: { card: HunterCard }) {
  const { data, setField, setFields, workingCard, saveMsg } = usePaperSheetAutosave(card);
  const [panel, setPanel] = useState<CharacterSheetPanel | null>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  return (
    <section className="live-hunter view-app" aria-label="Selected hunter">
      <CompactSheet.Provider value>
        <AppCharacterSheet
          card={workingCard}
          data={data}
          readOnly={false}
          setField={setField}
          setFields={setFields}
          panel={panel}
          onPanelChange={setPanel}
          onBack={() => setPanel(null)}
          backRef={backRef}
          saveMsg={saveMsg}
        />
      </CompactSheet.Provider>
    </section>
  );
}
