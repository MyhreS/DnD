import { useEffect, useState } from "react";
import { watchPlans, writePlan } from "@/api/encounterPlans";
import { validEncounter, type EncounterDraft, type EncounterPlan } from "../lib/encounters";

const samples = new Map<string, EncounterPlan[]>();

/** The parent screen is keyed by account and campaign. */
export function useEncounterPlans(uid: string | undefined, worldId: string | undefined, preview: boolean) {
  const key = JSON.stringify([uid, worldId]);
  const [plans, setPlans] = useState<EncounterPlan[] | null>(() => preview ? samples.get(key) ?? [] : null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (preview || !uid || !worldId) return;
    const fail = () => {
      setPlans(null);
      setError("Couldn’t read the prepared encounters.");
    };
    return watchPlans({ uid, worldId, preview }, setPlans, fail);
  }, [uid, worldId, preview, retry]);

  async function save(current: EncounterPlan | null, draft: EncounterDraft | null) {
    if (!uid || !worldId || busy || !plans || (draft && !validEncounter(draft))) return;
    setError("");
    setBusy(true);
    try {
      if (!preview) return await writePlan({ uid, worldId, preview }, current, draft);
      const id = current?.id ?? crypto.randomUUID();
      const next = plans.filter(plan => plan.id !== id);
      if (draft) next.unshift({
        ...draft, title: draft.title.trim(), id, updatedAt: Date.now(), revision: (current?.revision ?? 0) + 1,
      });
      samples.set(key, next);
      setPlans(next);
      return id;
    } catch {
      setError("Couldn’t save. Check the connection or reopen the latest encounter before editing.");
    } finally {
      setBusy(false);
    }
  }

  return { plans, save, busy, error, clear: () => setError(""), retry: () => { setError(""); setRetry(n => n + 1); } };
}
