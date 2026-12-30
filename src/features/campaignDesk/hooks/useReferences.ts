import { useEffect, useMemo, useState } from "react";
import { readReferences } from "@/api/campaignReferences";
import { useMediaLibrary } from "../media/hooks/useMediaLibrary";
import type { CampaignScope } from "../types";
import { empty, type Catalogue } from "../reference/model";

export function useReferences(scope: CampaignScope, enabled: boolean, catalogueId = scope.worldId) {
  const { uid, worldId, preview } = scope;
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([uid, worldId, catalogueId, preview, attempt]);
  const [record, setRecord] = useState<{ key: string; data: Catalogue; failed?: boolean }>();
  const media = useMediaLibrary(scope, enabled);
  const shared = catalogueId !== worldId;
  const art = useMediaLibrary({ ...scope, worldId: catalogueId }, enabled && shared);
  useEffect(() => {
    if (!enabled) return;
    let closed = false;
    const local = readReferences({ uid, worldId, preview });
    const result = shared ? Promise.all([local, readReferences({ uid, worldId: catalogueId, preview })])
      .then(([campaign, library]) => ({ ...library, albums: campaign.albums, imports: campaign.imports })) : local;
    result.then(
      data => { if (!closed) setRecord({ key, data }); },
      () => { if (!closed) setRecord({ key, data: empty, failed: true }); },
    );
    return () => { closed = true; };
  }, [uid, worldId, preview, enabled, key, shared, catalogueId]);
  const current = record?.key === key ? record : null;
  const data = current?.data ?? empty;
  const files = useMemo(() => {
    const index = new Map(media.files?.map(file => [file.id, file]));
    if (shared && art.files) {
      const allowed = new Set(data.items.flatMap(item => item.images));
      for (const link of Object.values(data.links)) for (const id of link.images ?? []) allowed.add(id);
      for (const file of art.files) {
        if (file.kind === "image" && allowed.has(file.id)) index.set(file.id, { ...file, artworkWorld: catalogueId });
      }
    }
    return index;
  }, [media.files, art.files, data, shared, catalogueId]);
  const imported = useMemo(() => new Set(data.imports), [data]);
  return {
    scope, media, files, data, imported, loading: !current, error: !!current?.failed || !!media.error || (shared && !!art.error),
    retry: () => { setAttempt(n => n + 1); media.retry(); if (shared) art.retry(); },
  };
}
