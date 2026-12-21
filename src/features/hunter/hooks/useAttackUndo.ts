import { useEffect, useState } from "react";
import type { SlotAssignment } from "@/types";

/** The inverse of a quick action, applied to the hunter as it is when Undo is
 * tapped (not as it was), so other edits made meanwhile survive. */
export type UndoAction =
  | { type: "qty"; id: string; delta: number }
  | { type: "pickup"; id: string; count: number; slots?: Array<SlotAssignment | null> }
  | { type: "throw"; id: string; count: number };

export interface AttackUndo {
  /** What just happened, e.g. "Fired 1 Bullet · Bullets 11". */
  label: string;
  action: UndoAction;
  /** A fresh object per action, so a new action restarts the timer. */
  at: number;
}

/** The last quick action on the Attacks page (fire, throw, pick up), undoable
 * for `ms` before the offer steps aside. */
export function useAttackUndo(ms = 5_000) {
  const [undo, setUndo] = useState<AttackUndo | null>(null);
  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => setUndo(null), ms);
    return () => window.clearTimeout(timer);
  }, [undo, ms]);
  return {
    undo,
    offer: (label: string, action: UndoAction) => setUndo({ label, action, at: Date.now() }),
    dismiss: () => setUndo(null),
  };
}

export type OfferUndo = (label: string, action: UndoAction) => void;
