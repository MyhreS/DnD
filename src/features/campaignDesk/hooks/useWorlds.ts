import { useEffect, useState } from "react";
import { createWorld, watchWorlds, type SavedWorld } from "@/api/savedCampaigns";

import { deleteEmptyCampaign } from "@/api/campaignAccess";

const sample = new Map<string, SavedWorld[]>();

export function useWorlds(uid: string, preview: boolean) {
  const [worlds, setWorlds] = useState<SavedWorld[] | null>(() => preview ? sample.get(uid) ?? [{ id: "preview-world", name: "The Ashen Marches", joinCode: "3DE393" }] : null);
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [gone, setGone] = useState<string | null>(null);

  useEffect(() => {
    if (preview) return;
    return watchWorlds(uid, setWorlds, () => { setWorlds(null); setFailed(true); });
  }, [uid, preview, retry]);

  async function create(name: string) {
    if (saving || !name.trim()) return;
    setSaving(true);
    setError("");
    try {
      if (!preview) return await createWorld(uid, name);
      const world = { id: crypto.randomUUID(), name: name.trim(), joinCode: crypto.randomUUID().replaceAll("-", "").slice(0, 6).toUpperCase() };
      const next = [world, ...(worlds ?? [])];
      sample.set(uid, next);
      setWorlds(next);
      return world.id;
    } catch {
      setError("Couldn’t save this campaign. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return {
    worlds, failed, saving, error, gone, create,
    /** Delete an empty campaign. Resolves to an error message, or null once it's gone. */
    async discard(world: SavedWorld, leave: () => void) {
      if (saving) return "Still saving. Try again in a moment.";
      setSaving(true);
      try {
        if (!preview) await deleteEmptyCampaign({ worldId: world.id, name: world.name });
        // Leave first, then drop it from the list so it never shows there again.
        leave();
        setGone(world.id);
        setWorlds(current => {
          const next = current?.filter(w => w.id !== world.id) ?? null;
          if (preview && next) sample.set(uid, next);
          return next;
        });
        return null;
      } catch (cause) {
        return (cause as { code?: string })?.code === "functions/failed-precondition"
          ? "This campaign isn’t empty any more, so it wasn’t deleted. Open Delete campaign again to clear what’s left."
          : "Couldn’t delete this campaign. Check your connection and try again.";
      } finally { setSaving(false); }
    },
    reconnect: () => { setFailed(false); setRetry((value) => value + 1); },
  };
}
