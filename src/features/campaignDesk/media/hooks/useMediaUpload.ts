import { useEffect, useRef, useState } from "react";
import { uploadCampaignMedia } from "@/api/campaignMedia";
import type { CampaignScope } from "../../types";
import { fileTitle, MediaError, mediaErrorMessage } from "../lib/mediaFiles";

interface Transfer {
  title: string;
  index: number;
  count: number;
  percent: number | null;
  cancelling: boolean;
}

export function useMediaUpload(scope: CampaignScope, folder?: string) {
  const controller = useRef<AbortController | null>(null);
  const [transfer, setTransfer] = useState<Transfer | null>(null);
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);

  useEffect(() => {
    const abort = () => controller.current?.abort();
    window.addEventListener("pagehide", abort);
    return () => {
      window.removeEventListener("pagehide", abort);
      abort();
      controller.current = null;
    };
  }, []);

  async function upload(files: File[]) {
    if (controller.current || !files.length) return;
    setNotice(null);
    const request = new AbortController();
    controller.current = request;
    const { signal } = request;
    let failed = 0;
    let firstError = "";
    let saved = 0;
    // Keep just one resumable upload in flight, including for a large drop.
    for (const [index, file] of files.entries()) {
      if (signal.aborted) break;
      const title = fileTitle(file);
      setTransfer({ title, index: index + 1, count: files.length, percent: 0, cancelling: false });
      try {
        await uploadCampaignMedia(scope, file, signal, percent => {
          if (!signal.aborted) setTransfer(current => current && { ...current, percent });
        }, folder);
        saved++;
      } catch (error) {
        if (signal.aborted && !(error instanceof MediaError)) break;
        failed++;
        const name = title.length > 30 ? title.slice(0, 29) + "…" : title;
        firstError ||= `“${name}” · ${mediaErrorMessage(error, "Upload failed. Check your connection and try again.")}`;
      }
    }
    if (controller.current !== request) return;
    controller.current = null;
    setTransfer(null);
    if (failed) {
      setNotice({ error: true, text: (failed > 1 ? `${failed} uploads failed. ` : "") + firstError });
    } else if (saved !== files.length) {
      setNotice({ error: false, text: saved ? `Upload cancelled. Kept ${saved} completed.` : "Upload cancelled." });
    } else {
      setNotice({ error: false, text: saved === 1 ? "File added." : `${saved} files added.` });
    }
  }

  function cancel() {
    controller.current?.abort();
    setTransfer(current => current && { ...current, cancelling: true });
  }

  return { upload, transfer, cancel, notice, dismiss: () => setNotice(null) };
}
