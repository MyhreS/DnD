import { useState, type ReactNode } from "react";
import type { EnemyTemplate, Game } from "@/types";
import { BattleEmblem } from "@/features/game/components/BattleEmblem";
import { BattleHistory } from "./BattleHistory";
import { EncounterPlanner } from "./EncounterPlanner";
import type { useEncounterPlans } from "./hooks/useEncounterPlans";
import "./encounters.css";

interface Props {
  game: Game | null;
  history: Game | null;
  preview: boolean;
  catalogue: ReturnType<typeof useEncounterPlans>;
  enemies: EnemyTemplate[];
  onPrepare: (planId: string) => void;
  onSessions: () => void;
  onBestiary: () => void;
  setup: ReactNode;
  rest: ReactNode;
  renderBattle: ((back: () => void) => ReactNode) | null;
}

type View = "Initiative" | "Encounters" | "Battle history" | "Live battle";

export function BattlesChapter({ game, history, preview, onSessions, setup, rest, renderBattle, ...props }: Props) {
  const current = renderBattle ? game?.id + ":" + game?.combat?.encounterId : null;
  const [last, setLast] = useState(current);
  const [view, setView] = useState<View>(current ? "Live battle" : "Encounters");
  // A new fight opens here, without taking over the session's prep page.
  if (current !== last) {
    setLast(current);
    setView(current ? "Live battle" : "Encounters");
  }
  return (
    <div className="cs-battles">
      <nav className="cs-battle-tabs" aria-label="Battle chapters">
        <BattleEmblem />
        <button type="button" aria-pressed={view === "Initiative"} onClick={() => setView("Initiative")}>Initiative</button>
        <button type="button" aria-pressed={view === "Encounters"} onClick={() => setView("Encounters")}>Encounters</button>
        <button type="button" aria-pressed={view === "Battle history"} onClick={() => setView("Battle history")}>Battle history</button>
        {renderBattle ? (
          <button type="button" className="cs-live-battle" aria-pressed={view === "Live battle"} onClick={() => setView("Live battle")}>
            <span>Round {game?.combat?.round} · </span>Live battle
          </button>
        ) : setup}
      </nav>
      <div className="cs-planner rest-view" hidden={view !== "Initiative"}>{rest}</div>
      <div className="cs-planner" hidden={view !== "Encounters"}>
        <EncounterPlanner game={game} {...props} />
      </div>
      {view === "Live battle" && renderBattle && (
        <div className="desk-session desk-panel">{renderBattle(onSessions)}</div>
      )}
      {view === "Battle history" && (history
        ? <BattleHistory key={history.id} game={history} preview={preview} />
        : <section className="desk-panel desk-empty">
          <h2>Battle history</h2>
          <p>Open a session to review its battles.</p>
          <button type="button" className="btn btn-ghost" onClick={onSessions}>Go to sessions</button>
        </section>)}
    </div>
  );
}
