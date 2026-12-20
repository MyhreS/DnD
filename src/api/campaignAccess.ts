import { collection, doc, onSnapshot, query, where } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "@/lib/firebase";
import type { GameLocation, GamePhase } from "@/types";

export interface CampaignMember {
  tableId: string;
  uid: string;
  dmUid: string;
  worldId: string;
  name: string;
  /** Empty after the player took their Hunter out of the campaign. */
  characterId: string;
  hunterName: string;
  playerName: string;
  joinedAt: number;
}

export type JoinedCampaign = CampaignMember & {
  table?: { gameId: string | null; status: "active" | "lobby" | null; title: string };
};

export type SwitchRequest = { ok: false; switchFrom: string; title: string; worldName?: string };

/** The session a DM is still running elsewhere, which holds their only seat. */
export interface SessionConflict {
  role: "dm";
  gameId: string;
  title: string;
  worldName: string;
  worldId: string | null;
  started: boolean;
  phase: GamePhase;
  location: GameLocation;
}

/** Reads the conflict `enterCampaign` attaches to its refusal, if any. */
export function sessionConflict(error: unknown): SessionConflict | null {
  const conflict = (error as { details?: { conflict?: SessionConflict } })?.details?.conflict;
  return conflict?.role === "dm" && typeof conflict.gameId === "string" ? conflict : null;
}

export const prepareCampaign = httpsCallable<
  { worldId: string; name?: string } | { previousGameId: string }, { tableId: string }
>(functions, "prepareCampaign");
export const deleteEmptyCampaign = httpsCallable<{ worldId: string; name: string }, { ok: true }>(functions, "deleteEmptyCampaign");
/** What still keeps a campaign from being empty, as `deleteEmptyCampaign` checks it. */
export interface CleanupStatus {
  members: number;
  sessions: number;
  /** A session is running; it must be ended before sessions can be deleted. */
  live: boolean;
  /** A stale session pointer; deleting the sessions clears it. */
  table: boolean;
  /** Saved items per private campaign collection (journal, bestiary, media, …). */
  content: Record<string, number>;
}
export const campaignCleanupStatus = httpsCallable<{ worldId: string }, CleanupStatus>(functions, "campaignCleanupStatus");
/** DM only: deletes every session, or one content collection, of a campaign. */
export const clearCampaignData = httpsCallable<{ worldId: string; kind: string }, { ok: true }>(functions, "clearCampaignData");
export const joinByCode = httpsCallable<{ code: string; characterId: string }, { tableId: string }>(functions, "joinCampaign");
export const enterCampaign = httpsCallable<
  { tableId: string; gameId: string | null; switchFrom?: string; characterId?: string },
  { ok: true } | SwitchRequest
>(functions, "enterCampaign");
/** Unbinds a Hunter from a campaign (the member stays), or with `remove`
 * (DM only) removes the player. Without `playerUid` it acts on yourself. */
export const removeFromCampaign = httpsCallable<
  { tableId: string; playerUid?: string; remove?: boolean }, { ok: true }
>(functions, "removeFromCampaign");
export const startCampaignSession = httpsCallable<{ gameId: string }, { ok: true }>(functions, "startCampaignSession");

function members(uid: string, worldId: string | null, receive: (list: CampaignMember[]) => void, fail: () => void) {
  const records = collection(db, "campaignMembers");
  const scope = worldId ? query(records, where("dmUid", "==", uid), where("worldId", "==", worldId))
    : query(records, where("uid", "==", uid));
  return onSnapshot(scope, snap => {
    const list = snap.docs.map(row => {
      const { uid, dmUid, worldId, name, characterId, hunterName, playerName, joinedAt } = row.data();
      return { tableId: worldId + "." + dmUid, uid, dmUid, worldId, name, characterId, hunterName, playerName, joinedAt };
    });
    receive(list.sort((a, b) => b.joinedAt - a.joinedAt));
  }, fail);
}

export function watchRoster(uid: string, worldId: string, receive: (list: CampaignMember[]) => void, fail: () => void) {
  return members(uid, worldId, receive, fail);
}

/** Only membership links are discoverable. Each points at the current lobby
 * or live session, without giving absent players access to the game itself. */
export function watchJoinedCampaigns(uid: string, receive: (list: JoinedCampaign[]) => void, fail: () => void) {
  const tables = new Map<string, JoinedCampaign["table"]>();
  const watching = new Map<string, () => void>();
  let current: CampaignMember[] = [];
  const emit = () => receive(current.map(member => ({ ...member, table: tables.get(member.tableId) })));
  const stop = members(uid, null, list => {
    current = list;
    for (const [id, unsubscribe] of watching) {
      if (list.some(row => row.tableId === id)) continue;
      unsubscribe();
      watching.delete(id);
      tables.delete(id);
    }
    for (const { tableId } of list) {
      if (watching.has(tableId)) continue;
      watching.set(tableId, onSnapshot(doc(db, "campaignTables", tableId), snap => {
        if (!snap.exists()) {
          if (!snap.metadata.fromCache) fail();
          return;
        }
        const { gameId, status, title } = snap.data();
        tables.set(tableId, { gameId, status, title });
        emit();
      }, fail));
    }
    emit();
  }, fail);
  return () => {
    stop();
    watching.forEach(unsubscribe => unsubscribe());
  };
}
