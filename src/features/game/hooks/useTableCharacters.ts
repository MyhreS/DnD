import { useEffect, useState } from "react";
import { subscribeTableCharacters } from "@/api/players";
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
  return data?.key === key ? data : { characters: key ? null : [], error: null };
}
