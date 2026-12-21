import type { Game } from "@/types";

export interface TableActions {
  busy: boolean;
  /** Start the waiting session, or open and start a new one. */
  onStartTable: () => void;
  /** Show the running battle. */
  onGoToBattle: () => void;
}

interface Props extends TableActions {
  game: Game | null;
  title: string;
  /** Planner is saving, or the lineup cannot be used yet. */
  blocked: boolean;
  onStart: () => void;
}

/** The one place an encounter becomes a battle: start the session if needed, then start the fight. */
export function EncounterStart({ game, title, busy, blocked, onStart, onStartTable, onGoToBattle }: Props) {
  if (game?.status === "active" && game.combat?.active) return (
    <div className="cs-encounter-start" data-state="battle">
      <p role="status"><strong>Battle in progress</strong> Finish it before starting another.</p>
      <button className="btn btn-primary" type="button" onClick={onGoToBattle}>Go to battle</button>
    </div>
  );
  const live = game?.status === "active";
  const waiting = game?.status === "lobby";
  return (
    <div className="cs-encounter-start" data-state={live ? "live" : "closed"}>
      <p id="cs-encounter-start-note">
        {live ? <>Review the lineup, then start the fight in {game.title}.</>
          : waiting ? <><strong>Start a session first.</strong> “{game.title}” is waiting for you.</>
          : <><strong>Start a session first.</strong> A new session opens for your table.</>}
      </p>
      {!live && <button className="btn btn-ghost" type="button" disabled={busy} onClick={onStartTable}>
        {busy ? "Starting…" : waiting ? "Start session" : "Start new session"}
      </button>}
      <button className="btn btn-primary" type="button" disabled={!live || busy || blocked}
        aria-label={"Start battle with " + title} aria-describedby="cs-encounter-start-note" onClick={onStart}>
        Start battle
      </button>
    </div>
  );
}
