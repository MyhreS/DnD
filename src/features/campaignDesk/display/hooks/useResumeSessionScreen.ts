import { useEffect } from "react";
import type { CampaignMedia } from "../../types";
import type { Presentation, SessionScreenController } from "../lib/session";

/** How long a re-attached screen waits for the battle or media to load. */
const patience = 10_000;

/** After a reload of the DM tab, the screen tab or both (including an app
 * update), put back what the DM last showed. With nothing remembered (a new
 * DM tab), a running battle comes back. An explicit clear stays cleared, and
 * a different encounter is never swapped in without a cue. */
export function useResumeSessionScreen(
  session: SessionScreenController, view: Presentation,
  battle: { has: boolean; source: string }, files: ReadonlyMap<string, CampaignMedia>,
) {
  const resuming = !!view.host && view.resumed;
  useEffect(() => {
    if (!resuming) return;
    const memory = session.recall() ?? { scene: "battle" as const, source: battle.source };
    switch (memory.scene) {
      case "battle":
        // Still loading: wait. The timer below gives up if it never comes.
        if (!battle.has) return;
        if (memory.source === battle.source) session.show("battle", "", battle.source);
        else session.settle();
        return;
      case "handout":
        session.show("handout", memory.text);
        return;
      case "shop":
        session.show("shop", "", "", memory.offers);
        return;
      case "media": {
        const file = files.get(memory.id);
        if (file) session.cue(file, "screen");
        return;
      }
      default:
        session.settle();
    }
  }, [session, resuming, battle.has, battle.source, files]);

  useEffect(() => {
    if (!resuming) return;
    const timer = setTimeout(session.settle, patience);
    return () => clearTimeout(timer);
  }, [session, resuming]);
}
