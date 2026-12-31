import { vault } from "../lib/recovery";
import { createStore } from "zustand/vanilla";
import type { CampaignScope } from "../../types";
import {
  entryText, newestFirst, sameEntry, validEntry,
  type EntryKind, type EntryText, type JournalEntry,
} from "../lib/entries";

interface Draft {
  entry: JournalEntry;
  original?: JournalEntry;
}

interface State {
  saved: Map<string, JournalEntry>;
  drafts: Map<string, Draft>;
  selected: string | null;
  reading: boolean;
  incomplete: boolean;
  phase: "loading" | "ready" | "failed";
  busy: "save" | "delete" | "import" | null;
  error: string;
}

export function journalPages({ saved, drafts }: State) {
  const pages = new Map(saved);
  drafts.forEach(({ entry }, id) => pages.set(id, entry));
  return [...pages.values()].sort(newestFirst);
}

export function hasConflict({ saved, drafts }: State, id: string) {
  const original = drafts.get(id)?.original;
  const current = saved.get(id);
  return !!original && (!current || !sameEntry(original, current));
}

function freshEntry(text: EntryText): JournalEntry {
  const now = Date.now();
  return { ...entryText(text), id: crypto.randomUUID(), createdAt: now, updatedAt: now };
}

function createJournal(scope: CampaignScope) {
  const store = createStore<State>(() => ({
    saved: new Map(), drafts: new Map(), selected: null, reading: false,
    phase: scope.preview ? "ready" : "loading", busy: null, error: "", incomplete: false,
  }));
  const { getState: get, setState: set } = store;

  function open(id: string | null) {
    if (!get().busy) set({ selected: id ?? get().selected, reading: !!id, error: "" });
  }

  function start(kind: EntryKind, parent?:string) {
    if (get().busy) return;
    const drafts = new Map(get().drafts);
    // Reuse an untouched blank instead of accumulating empty pages.
    for (const [id, { entry, original }] of drafts) {
      if (!original && !entry.title && !entry.notes && !entry.handout && !entry.pinned) drafts.delete(id);
    }
    const entry = freshEntry({ title: "", kind, notes: parent ? "\n\n@parent "+parent : "", handout: "", pinned: false });
    drafts.set(entry.id, { entry });
    set({ drafts, selected: entry.id, reading: true, error: "" });
  }

  function edit(entry: JournalEntry, patch: Partial<EntryText>) {
    if (get().busy) return;
    const drafts = new Map(get().drafts);
    const original = drafts.get(entry.id)?.original ?? get().saved.get(entry.id);
    const changed = { ...entry, ...patch };
    if (original && sameEntry(original, changed)) drafts.delete(entry.id);
    else drafts.set(entry.id, { entry: changed, original });
    set({ drafts, selected: entry.id, reading: true, error: "" });
  }

  async function commit(busy: NonNullable<State["busy"]>, operation: () => Promise<void>) {
    if (get().busy || get().phase !== "ready") return;
    set({ busy, error: "" });
    try {
      if (busy==="delete" && (!scope.preview || typeof indexedDB!=="undefined")) {
        if(get().incomplete)throw Error();
        await vault(scope).capture([...get().saved.values()]);
      }
      await operation();
      set({ busy: null });
    } catch {
      const message = {
        save: "Couldn’t save. Your draft is here. Try saving again.",
        delete: "Couldn’t delete this entry. Check your connection and try again.",
        import: "Couldn’t import the file. Check your connection and try again.",
      };
      set({ busy: null, error: message[busy] });
    }
  }

  function save(id: string) {
    const draft = get().drafts.get(id);
    if (!draft || !validEntry(draft.entry)) return;
    const copy = hasConflict(get(), id);
    const item = copy ? freshEntry(draft.entry) : {
      ...draft.entry, ...entryText(draft.entry), updatedAt: Date.now(),
    };
    return commit("save", async () => {
      if (!scope.preview) {
        const api = await import("@/api/campaignJournal");
        if (draft.original && !copy) await api.changeJournalEntry(scope, draft.original, item);
        else await api.addJournalEntries(scope, [item]);
      }
      const drafts = new Map(get().drafts);
      drafts.delete(id);
      const saved = new Map(get().saved);
      const confirmed = saved.get(item.id);
      if (get().phase === "ready" && (!confirmed || !sameEntry(confirmed, item))) saved.set(item.id, item);
      set({ saved, drafts, selected: item.id });
    });
  }

  function pin(entry: JournalEntry) {
    const isSaved = !get().drafts.has(entry.id);
    edit(entry, { pinned: !entry.pinned });
    if (isSaved) void save(entry.id);
  }

  function remove(entry: JournalEntry) {
    if (get().busy) return;
    const drafts = new Map(get().drafts);
    if (drafts.delete(entry.id)) {
      set({ drafts, selected: get().saved.has(entry.id) ? entry.id : null, error: "" });
      return;
    }
    return commit("delete", async () => {
      if (!scope.preview) {
        const api = await import("@/api/campaignJournal");
        await api.changeJournalEntry(scope, entry, null);
      }
      const saved = new Map(get().saved);
      saved.delete(entry.id);
      set({ saved, selected: null });
    });
  }

  function add(items: EntryText[]) {
    if (!items.length || !items.every(validEntry)) return;
    const entries = items.map(freshEntry);
    return commit("import", async () => {
      if (!scope.preview) {
        const api = await import("@/api/campaignJournal");
        await api.addJournalEntries(scope, entries);
      }
      const saved = new Map(get().saved);
      if (get().phase === "ready") {
        for (const item of entries) if (!saved.has(item.id)) saved.set(item.id, item);
      }
      set({ saved, selected: entries[0].id, reading: true });
    });
  }

  function recover(items: JournalEntry[], replace = false) {
    return commit("import", async ()=>{
      const {saved,drafts,incomplete}=get();
      if(incomplete || drafts.size || !items.length || (replace && items.length!==1)) throw Error();
      await vault(scope).capture([...saved.values()],true);
      const api=scope.preview ? null : await import("@/api/campaignJournal");
      if(replace) {
        const original=saved.get(items[0].id);
        if(!original) throw Error();
        await api?.changeJournalEntry(scope,original,items[0]);
      } else {
        if(items.some(p=>saved.has(p.id))) throw Error();
        for(let i=0;i<items.length;i+=50) await api?.addJournalEntries(scope,items.slice(i,i+50));
      }
      if(scope.preview){
        const next=new Map(saved);
        for(const p of items) next.set(p.id,p);
        set({saved:next});
      }
      set({selected:items[0].id,reading:true});
    });
  }
  return { store, open, start, edit, pin, save, remove, add, recover };
}

export type Journal = ReturnType<typeof createJournal>;

// The desk remounts chapters. Keep pending edits and writes scoped to the
// current page lifetime, never in localStorage, URLs or a persisted store.
const journals = new Map<string, Journal>();

/** Account changes end the lifetime of every private draft in this tab. */
export function clearCampaignDrafts() {
  for (const journal of journals.values()) journal.store.setState(journal.store.getInitialState(), true);
  journals.clear();
}

export function journalFor(scope: CampaignScope) {
  const key = JSON.stringify([scope.preview, scope.uid, scope.worldId]);
  let journal = journals.get(key);
  if (!journal) {
    journal = createJournal(scope);
    journals.set(key, journal);
  }
  return journal;
}
