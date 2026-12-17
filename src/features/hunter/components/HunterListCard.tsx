import { hunterArt } from "@/world/hunterArt";
import type { HunterCard } from "@/types";
import { cardClassName, portraitClass, characterVitals } from "../lib/papersheet";
import { Sigil } from "@/components/icons";

export function HunterListCard({ card, onOpen }: { card: HunterCard; onOpen: () => void }) {
  const stats = characterVitals(card);
  const portrait = portraitClass(card);
  const hp = stats.hpCur ?? card.currentHp ?? stats.hpMax;
  return (
    <button
      className="hunter-slot"
      type="button"
      aria-label={`Open ${card.name || "unnamed hunter"}`}
      onClick={onOpen}
    >
      {portrait ? <img src={hunterArt(portrait.id)} alt="" /> : <Sigil width={58} height={58} />}
      <span>
        <small>
          {cardClassName(card) || "Unassigned"} · Level {card.level}
        </small>
        <b>{card.name || "Unnamed hunter"}</b>
        <span>
          {hp != null && `HP ${hp}  `}
          {stats.ac != null && `AC ${stats.ac}`}
        </span>
      </span>
      <span aria-hidden="true">›</span>
    </button>
  );
}
