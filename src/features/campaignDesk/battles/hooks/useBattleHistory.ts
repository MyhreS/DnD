import { useEffect, useState } from "react";
import { subscribeBattleHistory, subscribeCombatants } from "@/api/combat";
import { previewCombatants } from "@/dev/preview";
import { emptyEncounter } from "@/features/play/lib/turnTimer";
import { useCombatStore } from "@/features/play/store/combatStore";
import type { Combatant, Game } from "@/types";
import { battleGroups, type BattleRecord } from "../lib/battle";

/** The latest encounter stays on the session. Older ones move into the
 * private archive when a replacement begins. Opening an ended session here
 * must never switch the live session's combat subscription. */
export function useBattleHistory(game: Game, preview: boolean) {
  const sample = useCombatStore(state => preview ? state.previewSessions[game.id] : undefined);
  const [samples] = useState(() => preview && (game.id === "preview-game" || game.id === "preview-history")
    ? previewCombatants() : []);
  const [archives, setArchives] = useState<BattleRecord[] | null>(null);
  const [latest, setLatest] = useState<Combatant[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (preview) return;
    let cancelled = false;
    const fail = () => { if (!cancelled) setFailed(true); };
    const stopHistory = subscribeBattleHistory(game.id, records => {
      if (!cancelled) setArchives(records);
    }, fail);
    const stopCurrent = subscribeCombatants(game.id, false, rows => {
      if (!cancelled) setLatest(rows);
    }, fail);
    return () => {
      cancelled = true;
      stopHistory();
      stopCurrent();
    };
  }, [game.id, preview]);

  const previous = preview ? sample?.history ?? [] : archives;
  const rows = preview ? sample?.combatants ?? samples : latest;
  if (!previous || !rows) return { records: null, failed };
  const encounter = sample?.combat ?? game.combat ?? emptyEncounter();
  const combat = { ...encounter, active: game.status === "active" && encounter.active };
  // Firestore can deliver the archive and game snapshots in either order.
  // Prefer a committed snapshot and never show one roster twice.
  const byId = new Map<string, BattleRecord>();
  if (game.status !== "lobby") {
    for (const group of battleGroups(combat, rows)) byId.set(group.id, group);
  }
  for (const record of previous) byId.set(record.id, record);
  const records = [...byId.values()].sort((a, b) => b.combat.encounterId - a.combat.encounterId);
  return { records, failed };
}
