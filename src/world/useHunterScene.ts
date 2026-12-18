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

export const useFocus = create<{ appearanceId: string | null }>(() => ({ appearanceId: null }));

export function useHunterScene(appearanceId: string | null) {
  useLayoutEffect(() => {
    if (appearanceId === null) return;
    useFocus.setState({ appearanceId });
    return () => useFocus.setState({ appearanceId: null });
  }, [appearanceId]);
}
