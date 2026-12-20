import { useLayoutEffect } from "react";
import { create, createStore } from "zustand";

// The chapel and the sheet share a pose across a page turn. The appearance
// picker owns its own rotation so browsing never turns the saved hunter.
export function createRotation() {
  return createStore<{ turnFor: string | null; turn: number; cast: number; action: number }>(() => ({
    turnFor: null, turn: 0, cast: 0, action: 0,
  }));
}
export const sceneRotation = createRotation();

type Focus = { appearanceId: string | null; hunterId: string | null };
export const useFocus = create<Focus>(() => ({ appearanceId: null, hunterId: null }));

export function useHunterScene(appearanceId: string | null, hunterId: string) {
  useLayoutEffect(() => {
    if (appearanceId === null) return;
    useFocus.setState({ appearanceId, hunterId });
    return () => useFocus.setState({ appearanceId: null, hunterId: null });
  }, [appearanceId, hunterId]);
}
