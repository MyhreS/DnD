import { useState } from "react";
import type { BattleCommands } from "../../lib/battleCommands";
import type { PublicBattle } from "../../types";

interface Props {
  battle: PublicBattle;
  commands: BattleCommands;
  showing: boolean;
  onShow: () => void;
}

export function QuickBattle({ battle, commands, showing, onShow }: Props) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const disabled = pending || commands.busy;
  async function step(direction: "previous" | "next") {
    if (disabled) return;
    setPending(true);
    try {
      setFailed(!await commands[direction]());
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="desk-quick-battle" aria-label="Battle">
      <div className="desk-display-heading">
        <h3>Battle</h3>
        <button type="button" className="game-text-button" aria-pressed={showing} aria-label="Show battle on TV"
          onClick={onShow}>{showing ? "On TV" : "Show on TV"}</button>
      </div>
      <div className="desk-quick-turn">
        <button type="button" aria-label="Previous battle turn" title="Previous turn"
          disabled={disabled || (battle.round <= 1 && !battle.activeIndex)} onClick={() => void step("previous")}>‹</button>
        <div aria-live="polite">
          <small>Round {battle.round} · Turn {battle.activeIndex + 1}/{battle.rows.length}</small>
          <strong title={battle.rows[battle.activeIndex].name}>{battle.rows[battle.activeIndex].name}</strong>
        </div>
        <button type="button" aria-label="Next battle turn" title="Next turn"
          disabled={disabled} onClick={() => void step("next")}>›</button>
      </div>
      {failed && <p role="alert">Couldn’t change turns. Try again.</p>}
    </section>
  );
}
