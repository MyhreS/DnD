import { HunterInsignia } from "@/features/hunter/components/appsheet/HunterInsignia";
import { characterVitals } from "@/features/hunter/lib/papersheet";
import type { HunterCard } from "@/types";

export function BattleHunterState({ card }: { card: HunterCard }) {
  const held = card.notTonight === true;
  const madness = Math.max(0, card.madness ?? 0);
  const max = characterVitals(card).sanityMax;
  const insane = max !== null && max > 0 && madness >= max;
  return (
    <div className="battle-hunter-state">
      <div className="battle-madness" aria-label={`Madness ${madness}${max ? " of " + max : ""}${insane ? ", Insane" : ""}`}>
        <HunterInsignia name="madness" />
        <span>Madness</span>
        <strong>{madness} <span>/ {max ?? "–"}</span></strong>
        <i aria-hidden="true"><span style={{ width: (max ? Math.min(100, 100 * madness / max) : 0) + "%" }} /></i>
      </div>
      <div className="battle-resolve">
        {insane && <span className="battle-state-chip is-insane">Insane</span>}
        <span className={held ? "is-ready" : undefined}
          title={held ? "The next blow that would drop this Hunter to 0 leaves them at 1 HP." : "Regained after a Long Rest."}>
          Not Tonight! {held ? "ready" : "used"}
        </span>
      </div>
    </div>
  );
}
