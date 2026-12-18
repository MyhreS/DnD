import { useState } from "react";
import type { EnemyTemplate, Game } from "@/types";

type Dialog =
  | { kind: "end-battle" | "finish-session" | "discard-session" | "create-item" | "enemies" }
  | { kind: "edit-enemy"; template: EnemyTemplate | "new" };

/** An open form or confirmation belongs to the game that opened it.
 * Another DM window can change the live session while this one is idle. */
export function useGameDialog(game: Game | null) {
  const [pending, setPending] = useState<{ target: string; dialog: Dialog } | null>(null);
  const target = game && game.status !== "ended"
    ? JSON.stringify([game.id, game.status, game.combat?.active ? game.combat.encounterId : null])
    : null;
  const dialog = pending?.target === target ? pending.dialog : null;
  if (pending && !dialog) setPending(null);

  function openDialog(next: Dialog) {
    if (!target || !game) return;
    if (next.kind === "discard-session" ? game.status !== "lobby" : game.status !== "active") return;
    if (next.kind === "end-battle" && !game.combat?.active) return;
    // Even a late save callback cannot replace a newer dialog.
    setPending(current => current === pending ? { target, dialog: next } : current);
  }

  function closeDialog() {
    setPending(current => current === pending ? null : current);
  }

  return { dialog, openDialog, closeDialog };
}
