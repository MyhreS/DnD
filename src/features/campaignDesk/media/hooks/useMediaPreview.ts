import { useCallback, useEffect, useRef, useState } from "react";
import { loadCampaignMedia } from "@/api/campaignMedia";
import type { CampaignMedia, CampaignScope } from "../../types";
import { mediaErrorMessage } from "../lib/mediaFiles";

export function useMediaPreview({ uid, worldId, preview }: CampaignScope, media: CampaignMedia) {
  // The parent keys this view by scope and ID. The bytes are immutable, so a
  // title edit or another file arriving must not interrupt playback.
  const [source] = useState(media);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const player = useRef<HTMLMediaElement | null>(null);
  const attach = useCallback((element: HTMLMediaElement | null) => {
    if (!element) return;
    element.disableRemotePlayback = true;
    element.src = url;
    player.current = element;
    return () => {
      // Drop pending range requests before the object URL is revoked.
      element.pause();
      element.removeAttribute("src");
      element.load();
      player.current = null;
    };
  }, [url]);

  useEffect(() => {
    let disposed = false;
    let objectUrl: string | undefined;
    // getBlob has no AbortSignal. Ignore stale reads without ever creating
    // an object URL for a selection the DM has already left.
    async function read() {
      if (disposed) return;
      try {
        const file = await loadCampaignMedia({ uid, worldId, preview }, source);
        if (disposed) return;
        objectUrl = URL.createObjectURL(file);
        setUrl(objectUrl);
      } catch (reason) {
        if (!disposed) setError(mediaErrorMessage(reason, "Couldn’t load the preview. Check your connection and try again."));
      }
    }
    queueMicrotask(read);
    return () => {
      disposed = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [uid, worldId, preview, source, attempt]);

  function retry() {
    setUrl("");
    setError("");
    setAttempt(value => value + 1);
  }

  function unsupported() {
    setError("This browser can’t preview the file. Try another format.");
  }

  return { url, error, retry, unsupported, attach, pause: () => player.current?.pause() };
}
