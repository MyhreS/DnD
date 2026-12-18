import { conditionName } from "@/data/conditions";
import { characterVitals, portraitLook } from "@/features/hunter/lib/papersheet";
import type { Combatant, HunterCard } from "@/types";
import { hunterArt } from "@/world/hunterArt";
import { combatVitals } from "../lib/combatPresentation";
import "./hunter-turn.css";

interface Props {
  card: HunterCard;
  row?: Combatant;
  current?: string;
  next?: string;
  open: (card: HunterCard) => void;
}

export function HunterTurn({ card, row, current, next, open }: Props) {
  const acting = !!row && !row.defeated && row.id === current;
  const status = !row ? "Watching this battle" : row.defeated ? "Fallen"
    : acting ? "Your turn" : row.id === next ? "You’re next" : "Your Hunter";
  const portrait = hunterArt(portraitLook(card)?.id);
  const { currentHp, maxHp, tempHp, ac } = row ? combatVitals(row, [card]) : fromSheet(card);
  const effects = row?.conditions.map(conditionName).join(", ");
  return (
    <section className={"hunter-turn" + (acting ? " is-acting" : "")} aria-label="Your battle">
      {portrait && <img src={portrait} alt="" />}
      <div className="hunter-turn-name">
        <strong role="status">{status}</strong>
        <span>{card.name}</span>
      </div>
      <div className="hunter-turn-stats">
        <span><b>{currentHp ?? "–"}/{maxHp ?? "–"}{tempHp > 0 && <em> +{tempHp}</em>}</b>HP</span>
        <span><b>{ac ?? "–"}</b>AC</span>
        {row && <span><b>{row.initiative}</b>Init</span>}
      </div>
      <button type="button" onClick={() => open(card)} aria-label="Open your character sheet">Sheet <span aria-hidden="true">›</span></button>
      {effects && <p title={effects}>{effects}</p>}
    </section>
  );
}

function fromSheet(card: HunterCard) {
  const { hpCur, hpMax, ac } = characterVitals(card);
  return { currentHp: hpCur, maxHp: hpMax, ac, tempHp: Math.max(0, Number(card.sheet?.hpTemp) || 0) };
}
