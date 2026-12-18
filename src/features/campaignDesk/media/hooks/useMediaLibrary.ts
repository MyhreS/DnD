import { useEffect, useState, useSyncExternalStore } from "react";
import { subscribeCampaignMedia } from "@/api/campaignMedia";
import type { MediaQueue } from "../../display/lib/queue";
import type { CampaignMedia, CampaignScope } from "../../types";
import { mediaErrorMessage } from "../lib/mediaFiles";

export function useMediaLibrary({ uid, worldId, preview }: CampaignScope, queue: MediaQueue) {
  const [files, setFiles] = useState<CampaignMedia[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const { items } = useSyncExternalStore(queue.subscribe, queue.snapshot);
  const queued = new Map<string, number>();
  for (const { media } of items) {
    if (media.kind !== "handout") queued.set(media.id, (queued.get(media.id) ?? 0) + 1);
  }

  useEffect(() => subscribeCampaignMedia({ uid, worldId, preview }, next => {
    setFiles(next);
    queue.sync(next);
  }, reason => {
    setFiles(null);
    queue.sync([]);
    setError(mediaErrorMessage(reason, "Couldn’t open the library. Check your connection and try again."));
  }), [uid, worldId, preview, attempt, queue]);

  function retry() {
    setError("");
    setAttempt(value => value + 1);
  }

  return { files, error, retry, queued };
}
