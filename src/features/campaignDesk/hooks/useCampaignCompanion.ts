import { useEffect, useState } from "react";
import { getCampaignCompanion, type CampaignCompanion } from "@/api/campaignCompanion";
import { useAuthStore } from "@/features/auth/store/authStore";

export function useCampaignCompanion(uid: string, preview: boolean) {
  const viewingAs = useAuthStore(state => state.viewAs);
  const [entry, setEntry] = useState<CampaignCompanion | null>(null);

  useEffect(() => {
    if (preview || viewingAs) return;
    let generation = 0;
    const clear = () => { ++generation; setEntry(null); };
    const refresh = () => {
      if (document.hidden || !navigator.onLine) return clear();
      const version = ++generation;
      void getCampaignCompanion(uid).then(value => {
        if (version === generation) setEntry(value);
      }).catch(() => { if (version === generation) clear(); });
    };
    refresh();
    window.addEventListener("pagehide", clear);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("offline", clear);
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      ++generation;
      window.removeEventListener("pagehide", clear);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("offline", clear);
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [uid, preview, viewingAs]);

  return !preview && !viewingAs ? entry : null;
}
