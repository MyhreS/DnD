import { useEffect, useState } from "react";
import { countPreparations } from "@/api/savedCampaigns";
import type { CampaignScope } from "../types";

interface Counts {
  uid: string;
  worldId: string;
  journal: number;
  media: number;
}

/** Counts are optional. All four chapters remain available offline. */
export function usePreparationCounts({ uid, worldId, preview }: CampaignScope) {
  const [saved, setSaved] = useState<Counts>();
  useEffect(() => {
    if (preview) return;
    let active = true;
    countPreparations(uid, worldId).then(counts => {
      if (active) setSaved({ uid, worldId, ...counts });
    }).catch(() => {});
    return () => { active = false; };
  }, [uid, worldId, preview]);

  return !preview && saved?.uid === uid && saved.worldId === worldId ? saved : undefined;
}
