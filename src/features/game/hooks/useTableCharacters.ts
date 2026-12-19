import { useEffect, useMemo, useState } from "react";
import { subscribeTableCharacters } from "@/api/players";
import { isPreviewActive } from "@/dev/preview";
import { usePlayerStore } from "@/features/hunter/store/playerStore";
import { useCombatStore } from "@/features/play/store/combatStore";
import type { HunterCard } from "@/types";

/** An unopened campaign never downloads the global character gallery. */
export function useTableCharacters(ids: string[]) {
  const key = [...new Set(ids.filter(id => /^[a-zA-Z0-9_-]{1,128}$/.test(id)))].sort().join(",");
  const [data, setData] = useState<{ key: string; characters: HunterCard[]; error?: string }>();
  useEffect(() => {
    if (!key) return;
    return subscribeTableCharacters(key.split(","),
      characters => setData({ key, characters }),
      () => setData({ key, characters: [], error: "Could not load the Hunters." }),
    );
  }, [key]);
  // Preview writes go to the in-memory player store. Its sample roster has
  // no Firestore subscription, so reuse just the matching local hunter.
  const preview = isPreviewActive();
  const local = usePlayerStore(state => preview ? state.card : null);
  const edited = useCombatStore(state => preview ? state.previewHunters : null);
  return useMemo(() => {
    if (data?.key !== key) return { characters: key ? null : [], error: null };
    if (!edited) return data;
    return { ...data, characters: data.characters.map(card =>
      edited[card.id] ?? (card.id === local?.id && card.ownerUid === local.ownerUid ? local : card)) };
  }, [data, key, local, edited]);
}
