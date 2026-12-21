import { useEffect } from "react";
import { useCombatStore } from "../store/combatStore";

/** Subscribe to a game's combatants while mounted. The store holds one
 * listener: a page shown over the kept DM desk (the big-screen board, a
 * hunter's table) can take it while the desk is hidden. The desk takes it
 * back once that page lets go, and never stops a listener it does not own. */
export function useCombatSync(gameId: string | null, publicView = false) {
  const sync = useCombatStore((s) => s.sync);
  const stop = useCombatStore((s) => s.stop);
  const free = useCombatStore((s) => s._gameId === null);
  useEffect(() => {
    if (gameId) sync(gameId, publicView);
  }, [gameId, publicView, sync]);
  useEffect(() => {
    if (free && gameId) sync(gameId, publicView);
  }, [free, gameId, publicView, sync]);
  useEffect(() => () => {
    const { _gameId, _publicView } = useCombatStore.getState();
    if (_gameId === gameId && _publicView === publicView) stop();
  }, [gameId, publicView, stop]);
}
