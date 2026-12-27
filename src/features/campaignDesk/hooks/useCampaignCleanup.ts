import { useEffect, useState } from "react";
import {
  campaignCleanupStatus, clearCampaignData, removeFromCampaign, type CampaignMember, type CleanupStatus,
} from "@/api/campaignAccess";
import type { CampaignScope } from "../types";

/** One thing that keeps the campaign from being empty, with the action that clears it. */
export interface Blocker { kind: string; count: number; label: string; action: string; note?: string }

const contentNames: Record<string, [string, string]> = {
  entries: ["journal entry", "Delete the journal"],
  enemies: ["bestiary enemy", "Delete the bestiary"],
  encounters: ["battle plan", "Delete all battle plans"],
  media: ["media file", "Delete all media"],
  delves: ["delve map", "Delete delve maps and progress"],
  sessionPrep: ["session prep", "Delete all session prep"],
};

function plural(count: number, word: string) {
  if (count === 1) return `1 ${word}`;
  return `${count} ${word.endsWith("y") ? word.slice(0, -1) + "ies" : word.endsWith("prep") ? word : word + "s"}`;
}

export function blockersOf(status: CleanupStatus): Blocker[] {
  const list: Blocker[] = [];
  if (status.members) list.push({ kind: "members", count: status.members, label: plural(status.members, "member"), action: "Remove all members" });
  if (status.sessions || status.table) list.push({
    kind: "sessions", count: status.sessions, label: status.sessions ? plural(status.sessions, "session") : "A session in progress",
    action: "Delete all sessions", note: status.live ? "End the live session first." : undefined,
  });
  for (const [group, count] of Object.entries(status.content)) {
    const [word, action] = contentNames[group] ?? [`${group} item`, `Delete all ${group}`];
    list.push({ kind: group, count, label: plural(count, word), action, note: group === "sessionPrep" && status.sessions ? "Goes with the sessions." : undefined });
  }
  return list;
}

/** Loads what blocks deleting this campaign and clears it one kind at a time. */
export function useCampaignCleanup(scope: CampaignScope, members: CampaignMember[] | null | undefined, sessions: number) {
  // Preview has no backend: start from the sample roster and sessions.
  const [status, setStatus] = useState<CleanupStatus | null>(() => scope.preview
    ? { members: members?.length ?? 0, sessions, live: false, table: false, content: {} } : null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (scope.preview) return;
    let live = true;
    campaignCleanupStatus({ worldId: scope.worldId })
      .then(result => { if (live) setStatus(result.data); })
      .catch(() => { if (live) setError("Couldn’t check what this campaign still holds. Check your connection and try again."); });
    return () => { live = false; };
  }, [scope.preview, scope.worldId, reload, members?.length, sessions]);

  async function clear(kind: string) {
    setBusy(kind);
    setError("");
    try {
      if (scope.preview) {
        setStatus(current => current && (kind === "members" || kind === "sessions"
          ? { ...current, [kind]: 0 } : { ...current, content: { ...current.content, [kind]: 0 } }));
      } else if (kind === "members") {
        // The DM's own removal path: it also takes their Hunters out of any open session.
        for (const member of members ?? []) await removeFromCampaign({ tableId: member.tableId, playerUid: member.uid, remove: true });
      } else {
        await clearCampaignData({ worldId: scope.worldId, kind });
      }
    } catch (cause) {
      setError((cause as { message?: string })?.message || "Couldn’t clear that. Try again.");
    } finally {
      setBusy(null);
      setReload(value => value + 1);
    }
  }

  return { blockers: status && blockersOf(status), busy, error, clear };
}
