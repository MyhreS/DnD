import { useLayoutEffect } from "react";
import { create } from "zustand";

export const useFocus = create<{
  classId: string | null;
  turnFor: string | null;
  turn: number;
}>(() => ({ classId: null, turnFor: null, turn: 0 }));

export function useHunterScene(classId: string | null) {
  useLayoutEffect(() => {
    if (classId === null) return;
    useFocus.setState({ classId });
    return () => useFocus.setState({ classId: null });
  }, [classId]);
}
