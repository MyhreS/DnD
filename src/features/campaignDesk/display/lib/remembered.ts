import type { CampaignScope } from "../../types";
import type { Offer } from "./offers";

/** What the DM last put on the session screen, so a reload of either tab (a
 * refresh or an app update) brings it back. Kept in this tab's session
 * storage: only the DM's own browser holds it, and it carries only what the
 * screen already showed in public. */
export type Remembered =
  | { scene: "ready" }
  | { scene: "battle"; source: string }
  | { scene: "handout"; text: string }
  | { scene: "shop"; offers: Offer[] }
  | { scene: "media"; id: string };

const key = ({ uid, worldId, preview }: CampaignScope) => "cs-session-screen:" + JSON.stringify([uid, worldId, !!preview]);

export function remember(scope: CampaignScope, value: Remembered) {
  try {
    sessionStorage.setItem(key(scope), JSON.stringify(value));
  } catch { /* storage blocked or full: a reload shows the hall */ }
}

export function recall(scope: CampaignScope): Remembered | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(key(scope)) ?? "null") as Remembered | null;
    return value && typeof value === "object" && typeof value.scene === "string" ? value : null;
  } catch {
    return null;
  }
}
