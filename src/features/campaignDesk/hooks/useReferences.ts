import { useEffect, useMemo, useState } from "react";
import { readReferences } from "@/api/campaignReferences";
import { useMediaLibrary } from "../media/hooks/useMediaLibrary";
import type { CampaignScope } from "../types";
import { empty, type Catalogue } from "../reference/model";

export function useReferences(scope: CampaignScope, enabled: boolean) {
  const { uid, worldId, preview } = scope;
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([uid, worldId, preview, attempt]);
  const [record, setRecord] = useState<{ key: string; data: Catalogue; failed?: boolean }>();
  const media = useMediaLibrary(scope, enabled);
  useEffect(() => {
    if (!enabled) return;
    let closed = false;
    readReferences({ uid, worldId, preview }).then(
      data => { if (!closed) setRecord({ key, data }); },
      () => { if (!closed) setRecord({ key, data: empty, failed: true }); },
    );
    return () => { closed = true; };
  }, [uid, worldId, preview, enabled, key]);
  const files = useMemo(() => new Map(media.files?.map(file => [file.id, file])), [media.files]);
  const current = record?.key === key ? record : null;
  const data = current?.data ?? empty;
  const imported = useMemo(() => new Set(data.imports), [data]);
  return {
    scope, media, files, data, imported, loading: !current, error: !!current?.failed || !!media.error,
    retry: () => { setAttempt(n => n + 1); media.retry(); },
  };
}
