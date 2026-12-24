import { useEffect, useMemo } from "react";
import { createStore, useStore } from "zustand";
import {
  copyEnemyTemplates,
  createEnemyTemplate,
  subscribeEnemyTemplates,
  updateEnemyTemplate,
} from "@/api/enemies";
import { previewEnemyTemplates } from "@/dev/preview";
import { templateStats } from "@/features/game/lib/enemies";
import type { EnemyStats, EnemyTemplate } from "@/types";

type LibraryState = {
  templates: EnemyTemplate[];
  tactics: ReadonlyMap<string, string>;
  loading: boolean;
  failed: boolean;
  busy: boolean;
  error: string | null;
  attempt: number;
};

function libraryStore(loading: boolean, templates: EnemyTemplate[] = []) {
  return createStore<LibraryState>(() => ({
    templates, tactics: new Map(), loading, failed: false, busy: false, error: null, attempt: 0,
  }));
}

// Only synthetic previews survive navigation. No browser storage or live account cache.
const previews = new Map<string, ReturnType<typeof libraryStore>>();

function scopedLibrary(uid: string | undefined, preview: boolean, worldId: string | null) {
  if (!uid || !preview) return libraryStore(Boolean(uid));
  const key = JSON.stringify([uid, worldId]);
  let store = previews.get(key);
  if (!store) {
    store = libraryStore(false, worldId === null ? previewEnemyTemplates() : []);
    previews.set(key, store);
  }
  return store;
}

function byName(a: EnemyTemplate, b: EnemyTemplate) {
  return a.name.localeCompare(b.name) || b.updatedAt - a.updatedAt;
}

export function useEnemyLibrary(uid: string | undefined, preview: boolean, worldId?: string | null) {
  const world = worldId === "legacy" ? null : worldId ?? null;
  // Switching owners or campaigns immediately detaches the entire old snapshot,
  // including any in-flight write and its eventual success or error.
  const store = useMemo(() => scopedLibrary(uid, preview, world), [uid, preview, world]);
  const { templates, tactics, busy, loading, failed, error, attempt } = useStore(store);

  useEffect(() => {
    if (!uid || preview) return;
    let active = true;
    const fail = () => {
      if (active) store.setState({
        templates: [], tactics: new Map(), failed: true, loading: false, error: "Could not load the enemy library.",
      });
    };
    try {
      const unsubscribe = subscribeEnemyTemplates(uid, (next, notes) => {
        if (active) store.setState({ templates: next, tactics: notes, failed: false, loading: false });
      }, fail, world);
      return () => { active = false; unsubscribe(); };
    } catch {
      fail();
    }
  }, [store, uid, preview, world, attempt]);

  function retry() {
    store.setState({ attempt: attempt + 1, error: null, loading: true, failed: false });
  }

  async function save<T>(operation: (owner: string) => Promise<T>, message: string): Promise<T | null> {
    const state = store.getState();
    if (!uid || state.busy || state.failed) return null;
    store.setState({ busy: true, error: null });
    try {
      return await operation(uid);
    } catch {
      store.setState({ error: message });
      return null;
    } finally {
      store.setState({ busy: false });
    }
  }

  function addPreview(entries: { stats: EnemyStats; tactics?: string | null }[]) {
    const now = Date.now();
    const notes = new Map(store.getState().tactics);
    const added = entries.map((entry) => {
      const id = `preview-enemy-${crypto.randomUUID()}`;
      if (entry.tactics) notes.set(id, entry.tactics);
      return { ...entry.stats, id, archived: false, createdAt: now, updatedAt: now };
    });
    store.setState({ templates: [...store.getState().templates, ...added].sort(byName), tactics: notes });
    return added;
  }

  function create(stats: EnemyStats, privateTactics?: string | null): Promise<EnemyTemplate | null> {
    return save(async (owner) => {
      if (preview) return addPreview([{ stats, tactics: privateTactics }])[0];
      const id = await createEnemyTemplate(owner, stats, world, privateTactics);
      const now = Date.now();
      return { ...stats, id, archived: false, createdAt: now, updatedAt: now };
    }, "Could not save the enemy. Try again.");
  }

  async function update(
    template: EnemyTemplate,
    patch: Partial<EnemyStats> & { archived?: boolean },
    privateTactics?: string | null,
  ): Promise<boolean> {
    return await save(async (owner) => {
      const state = store.getState();
      if (!state.templates.some((entry) => entry.id === template.id)) return false;
      if (preview) {
        const notes = new Map(state.tactics);
        if (privateTactics) notes.set(template.id, privateTactics);
        else if (privateTactics === null) notes.delete(template.id);
        store.setState({
          templates: state.templates.map((item) => item.id === template.id
            ? { ...item, ...patch, updatedAt: Date.now() }
            : item).sort(byName),
          tactics: notes,
        });
      } else {
        await updateEnemyTemplate(owner, template.id, patch, world, privateTactics);
      }
      return true;
    }, "Could not update the enemy. Try again.") ?? false;
  }

  function copy(selected: EnemyTemplate[], personalTactics: ReadonlyMap<string, string>) {
    if (!world || !selected.length) return Promise.resolve(null);
    const entries = selected.map((item) => ({ stats: templateStats(item), tactics: personalTactics.get(item.id) }));
    return save(async (owner) => preview
      ? addPreview(entries).map((item) => item.id)
      : copyEnemyTemplates(owner, world, entries), "Could not copy the selection. Try again.");
  }

  const battleTemplates = useMemo(() => templates.map(t => {
    const text = tactics.get(t.id) ?? "";
    const hpFormula = /^Group · General\b/m.test(text) && !/^Boss ·/m.test(text)
      ? text.match(/\bHP\s+(\d+d\d+(?:\s*[+−-]\s*\d+)?)(?=\s*\()/i)?.[1] : undefined;
    return hpFormula ? { ...t, hpFormula } : t;
  }), [templates, tactics]);
  return { templates: battleTemplates, tactics, busy, loading, failed, error, retry, create, update, copy };
}
