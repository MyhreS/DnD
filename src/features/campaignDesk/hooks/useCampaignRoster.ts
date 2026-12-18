import { useEffect, useState } from "react";
import { prepareCampaign, watchRoster, type CampaignMember } from "@/api/campaignAccess";
import type { SavedWorld } from "@/api/savedCampaigns";
import { previewParticipants } from "@/dev/preview";

// Reopening the same pre-code campaign while its first request is pending
// must not start two transactions competing for the same join code.
const preparing = new Map<string, ReturnType<typeof prepareCampaign>>();
function ensureCode(uid: string, worldId: string) {
  const key = JSON.stringify([uid, worldId]);
  const pending = preparing.get(key);
  if (pending) return pending;
  const request = prepareCampaign({ worldId }).finally(() => preparing.delete(key));
  preparing.set(key, request);
  return request;
}

export function useCampaignRoster(uid: string | undefined, world: SavedWorld | undefined, preview: boolean) {
  const [list, setList] = useState<CampaignMember[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const id = world?.id;
  const code = world?.joinCode;
  useEffect(() => {
    if (!uid || !id || preview || code) return;
    let active = true;
    void ensureCode(uid, id).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [uid, id, preview, code, retry]);

  useEffect(() => {
    if (!uid || !id || preview) return;
    return watchRoster(uid, id, setList, () => setFailed(true));
  }, [uid, id, preview, retry]);

  const members = preview && world && uid ? previewParticipants().filter(p => p.uid !== uid).map(p => ({
    uid: p.uid, dmUid: uid, tableId: "sample", worldId: world.id, name: world.name, joinedAt: p.joinedAt,
    characterId: p.characterId!, playerName: p.playerName || "Player", hunterName: p.name,
  })) : list;

  return {
    members, failed,
    retry: () => { setFailed(false); setRetry(value => value + 1); },
  };
}

export type CampaignRoster = ReturnType<typeof useCampaignRoster>;
