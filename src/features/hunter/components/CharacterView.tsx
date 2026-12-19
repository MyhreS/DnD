import { useNavigate } from "react-router-dom";
import { usePlayerStore } from "../store/playerStore";
import { HunterListCard } from "./HunterListCard";
import { RosterAppearance } from "./appsheet/HunterAppearance";
import { SheetCharacterView } from "./SheetCharacterView";
import type { HunterCard } from "@/types";

/** The /character "Hunters" screen. It ALWAYS lands on the LIST of your hunters
 * (it never auto-opens one); click a card to play, or Edit to open the sheet (deleting lives there). */
export function CharacterView({
  characters,
  openId,
  onOpen,
  onBack,
  onNew,
  onDelete,
}: {
  characters: HunterCard[];
  /** The hunter currently opened (detail view), or null while showing the list. */
  openId: string | null;
  onOpen: (id: string) => void;
  onBack: () => void;
  onNew: () => void;
  onDelete: (card: HunterCard) => Promise<boolean>;
}) {
  const navigate = useNavigate();
  const select = usePlayerStore((state) => state.select);
  const openCard = openId ? characters.find((c) => c.id === openId) ?? null : null;

  // Detail: selecting one Hunter opens the canonical character sheet.
  if (openCard) {
    return (
      <div>
        <button
          className="btn btn-ghost btn-sm no-print"
          style={{ width: "auto", marginBottom: 12 }}
          onClick={onBack}
        >
          ← All hunters
        </button>
        <SheetCharacterView
          key={openCard.id}
          card={openCard}
          autoOpen
          onDismiss={onBack}
          onDelete={onDelete}
        />
      </div>
    );
  }

  // List: every hunter as a tap-to-open card, plus a way to forge a new one.
  return (
    <div className="roster-panel">
      <div className="no-print" style={{ marginBottom: 12 }}>
        <p className="eyebrow" style={{ margin: 0 }}>Play as hunter</p>
        <h1 className="page-title" style={{ margin: 0 }}>Choose a hunter</h1>
      </div>

      <div className="hunter-roster desktop-list" role="group" aria-label="Your hunters">
        {characters.map((c) => (
          <div key={c.id} className="hunter-choice">
            <HunterListCard card={c} onOpen={() => {
              select(c.id);
              navigate("/play/hunter/games");
            }} />
            <div className="hunter-choices">
              <button type="button" aria-label={"Edit " + (c.name || "unnamed hunter")} onClick={() => onOpen(c.id)}>Edit</button>
              <RosterAppearance card={c} />
            </div>
          </div>
        ))}
      </div>

      <div className="choice-divider">or</div>
      <button className="btn btn-primary" onClick={onNew}>
        Create hunter
      </button>
    </div>
  );
}
