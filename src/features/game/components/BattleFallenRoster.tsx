import { useState } from "react";
import { useCharactersStore } from "@/features/play/store/charactersStore";
import { useCombatStore } from "@/features/play/store/combatStore";
import type { ArchivedCharacter, Combatant } from "@/types";
import { BattlePortrait } from "./BattleEmblem";

/** Recovery restores the Hunter's sheet first. It does not add a removed
 * combatant, or touch a later fight if the DM changed battles in the meantime. */
export function BattleFallenRoster({ gameId, isDm, disabled, fallen, combatants }: {
  gameId: string;
  isDm: boolean;
  disabled: boolean;
  fallen: ArchivedCharacter[];
  combatants: Combatant[];
}) {
  const recover = useCharactersStore(state => state.recover);
  const patch = useCombatStore(state => state.patch);
  const [returning, setReturning] = useState(false);
  if (!fallen.length) return null;
  const pending = fallen.filter(entry => entry.favorSpent).length;

  async function returnHunter(entry: ArchivedCharacter) {
    if (disabled || returning || !isDm) return;
    const row = combatants.find(c => c.kind === "pc" && c.characterId === entry.card.id);
    setReturning(true);
    try {
      if (await recover(entry) && row?.defeated) {
        await patch(gameId, row.id, { defeated: false, currentHp: null });
      }
    } finally {
      setReturning(false);
    }
  }

  return (
    <section className="battle-fallen" aria-label="The fallen">
      <h2>The fallen <small>{fallen.length}{pending > 0 && ` · ${pending} awaiting a Long Rest`}</small></h2>
      {fallen.map(entry => (
        <article key={entry.id}>
          <BattlePortrait monster={false} card={entry.card} />
          <div>
            <strong>{entry.card.name}</strong>
            <p>{entry.favorSpent
              ? "Favor spent. Returns with their gear during the Band’s next Long Rest."
              : "No Favor spent. Their gear dropped as loot."}</p>
          </div>
          {isDm && <button data-haptic="success" type="button" disabled={disabled || returning}
            onClick={() => void returnHunter(entry)}>
            {entry.favorSpent ? "Long Rest complete — return" : "Recover"}
          </button>}
        </article>
      ))}
    </section>
  );
}
