import { useState } from "react";
import type { EnemyTemplate, Game } from "@/types";
import { BattleEmblem } from "@/features/game/components/BattleEmblem";
import { BattleHistory } from "./BattleHistory";
import { EncounterPlanner } from "./EncounterPlanner";
import type { useEncounterPlans } from "./hooks/useEncounterPlans";
import "./encounters.css";

interface Props {
  game: Game | null;
  preview: boolean;
  catalogue: ReturnType<typeof useEncounterPlans>;
  enemies: EnemyTemplate[];
  onPrepare: (planId: string) => void;
  onSessions: () => void;
  onBestiary: () => void;
}

export function BattlesChapter({ game, preview, onSessions, ...props }: Props) {
  const [history, setHistory] = useState(Boolean(game?.combat?.active || game?.combat?.round));
  return (
    <div className="cs-battles">
      <nav className="cs-battle-tabs" aria-label="Battle chapters">
        <BattleEmblem />
        <button type="button" aria-pressed={!history} onClick={() => setHistory(false)}>Encounters</button>
        <button type="button" aria-pressed={history} onClick={() => setHistory(true)}>Battle history</button>
        {game?.combat?.active && <button className="cs-live-battle" type="button" onClick={onSessions}>
          <span>Round {game.combat.round} · </span>Live session ›
        </button>}
      </nav>
      <div className="cs-planner" hidden={history}>
        <EncounterPlanner game={game} {...props} />
      </div>
      {history && (game
        ? <BattleHistory key={game.id} game={game} preview={preview} />
        : <section className="desk-panel desk-empty">
          <h2>Battle history</h2>
          <p>Open a session to review its battles.</p>
          <button type="button" className="btn btn-ghost" onClick={onSessions}>Go to sessions</button>
        </section>)}
    </div>
  );
}
