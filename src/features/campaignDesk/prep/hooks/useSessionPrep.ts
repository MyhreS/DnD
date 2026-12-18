import { useEffect, useMemo, useState } from "react";
import { createStore, useStore } from "zustand";
import { watchSessionPrep, writeSessionPrep } from "@/api/sessionPrep";
import type { CampaignScope } from "../../types";
import { fitsPrepDocument, readMaterials, type Material } from "../lib/materials";

interface Saved {
  items: Material[];
  revision: number;
}
interface State {
  items: Material[] | null;
  revision: number;
  error: string;
  busy: boolean;
}

const samples = new Map<string, Saved>();
const conflict = "The materials changed elsewhere. Check the latest list before trying again.";

// Each selected session gets its own store. Even a late write response or a
// queued callback from a previous subscription can only touch its own list.
function sessionPrep(scope: CampaignScope, sessionId: string | undefined) {
  const key = JSON.stringify([scope.uid, scope.worldId, sessionId]);
  const store = createStore<State>(() => ({
    items: null, revision: 0, busy: false, error: "",
    ...(scope.preview && sessionId && (samples.get(key) ?? { items: [] })),
  }));
  const { getState: get, setState: set } = store;

  function connect() {
    if (scope.preview || !sessionId) return;
    let active = true;
    let stop: (() => void) | undefined;
    const fail = () => {
      if (active) set({ items: null, error: "Couldn’t load the session materials. Check your connection and try again." });
    };
    const timeout = window.setTimeout(fail, 15_000);
    try {
      stop = watchSessionPrep(scope, sessionId, (items, revision) => {
        if (!active) return;
        window.clearTimeout(timeout);
        // Reconnecting can repeat the same revision. A new array would look
        // like an edit to any dialog still holding the previous selection.
        const current = get();
        if (revision > current.revision || (!current.items && revision === current.revision)) {
          set({ items, revision, error: current.items ? current.error : "" });
        }
      }, fail);
    } catch {
      fail();
    }
    return () => {
      active = false;
      window.clearTimeout(timeout);
      stop?.();
    };
  }

  async function save(next: Material[], revision: number) {
    if (!sessionId || !get().items || get().busy) return false;
    const items = readMaterials(next);
    if (!items) {
      set({ error: "Check the materials for duplicates, missing titles or text over the limit." });
      return false;
    }
    if (!fitsPrepDocument(items)) {
      set({ error: "This list is too large to save. Move longer notes into the Journal and link them here." });
      return false;
    }
    const saved = { items, revision: revision + 1 };
    set({ busy: true, error: "" });
    try {
      const committed = revision === get().revision && (scope.preview
        ? (samples.get(key)?.revision ?? 0) === revision
        : await writeSessionPrep(scope, sessionId, revision, items));
      if (!committed) {
        set({ error: conflict });
        return false;
      }
      if (scope.preview) samples.set(key, saved);
      if (get().items && get().revision < saved.revision) set(saved);
      return true;
    } catch {
      set({ error: "Couldn’t save the materials. Check your connection and try again." });
      return false;
    } finally {
      set({ busy: false });
    }
  }

  return { store, connect, save };
}

export function useSessionPrep({ uid, worldId, preview }: CampaignScope, sessionId: string | undefined) {
  const prep = useMemo(() => sessionPrep({ uid, worldId, preview }, sessionId), [uid, worldId, preview, sessionId]);
  const { items, busy, error, revision } = useStore(prep.store);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => prep.connect(), [prep, attempt]);

  function retry() {
    if (prep.store.getState().busy) return;
    prep.store.setState({ error: "" });
    setAttempt(n => n + 1);
  }

  return { items, busy, error, retry, save: (next: Material[]) => prep.save(next, revision) };
}
