import { useEffect, useState } from "react";
import { subscribeCampaignMedia } from "@/api/campaignMedia";
import type { CampaignMedia, CampaignScope } from "../../types";
import { mediaErrorMessage } from "../lib/mediaFiles";

export function useMediaLibrary(
  { uid, worldId, preview }: CampaignScope, syncQueue: (files: CampaignMedia[]) => void,
) {
  const [files, setFiles] = useState<CampaignMedia[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => subscribeCampaignMedia({ uid, worldId, preview }, next => {
    setFiles(next);
    syncQueue(next);
  }, reason => {
    setFiles(null);
    syncQueue([]);
    setError(mediaErrorMessage(reason, "Couldn’t open the library. Check your connection and try again."));
  }), [uid, worldId, preview, attempt, syncQueue]);

  function retry() {
    setError("");
    setAttempt(value => value + 1);
  }

  return { files, error, retry };
}
