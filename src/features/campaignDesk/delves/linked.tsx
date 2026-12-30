import { useState } from "react";
import type { Combatant, Game } from "@/types";
import { useCombatStore } from "@/features/play/store/combatStore";
import { combatVitals } from "@/features/game/lib/combatPresentation";
import { enemyHealthChange } from "@/features/game/lib/enemyHealth";
export function LinkedHealth({ game, row }: { game: Game; row: Combatant }) {
  const [amount, set] = useState(1);
  const [error, report] = useState("");
  const vitals = combatVitals(row, []);
  async function adjust(action: "damage" | "heal" | "temporary") {
    const store = useCombatStore.getState(),
      turn = game.combat;
    const current = store.combatants.find((v) => v.id === row.id);
    if (
      !current ||
      !turn?.active ||
      store._gameId !== game.id ||
      store._publicView ||
      store.busy ||
      current.encounterId !== turn.encounterId ||
      current.kind !== "monster"
    )
      return;
    const change = enemyHealthChange(combatVitals(current, []), action, amount);
    const ok = change && (await store.patch(game.id, current.id, change, turn));
    report(ok ? "" : "Battle changed. Check the current turn.");
  }
  return (
    <div className="delve-row">
      <strong>
        {row.name} ·{" "}
        {row.defeated
          ? "Defeated"
          : vitals.currentHp === null
            ? (vitals.damageTaken ?? 0) + " damage"
            : vitals.currentHp + " / " + vitals.maxHp + " HP"}
      </strong>
      <span>
        AC {row.ac ?? "—"} · Initiative {row.initiative} · {vitals.tempHp} temp
        HP
      </span>
      {row.conditions.length > 0 && <span>{row.conditions.join(" · ")}</span>}
      {game.combat?.active && (
        <>
          <input
            aria-label="Battle points"
            type="number"
            min={0}
            max={9999}
            style={{ width: 75 }}
            value={amount}
            onChange={(e) =>
              set(Math.min(9999, Math.max(0, Math.trunc(+e.target.value))))
            }
          />
          <button
            disabled={!!row.defeated || !amount}
            onClick={() => void adjust("damage")}
          >
            Damage foe
          </button>
          <button disabled={!amount} onClick={() => void adjust("heal")}>
            Heal foe
          </button>
          <button
            disabled={!!row.defeated}
            onClick={() => void adjust("temporary")}
          >
            Set temp HP
          </button>
        </>
      )}
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
