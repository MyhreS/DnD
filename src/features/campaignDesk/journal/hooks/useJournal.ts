import { vault } from "../lib/recovery";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import type { CampaignScope } from "../../types";
import type { JournalEntry } from "../lib/entries";
import { journalFor } from "../store/journal";

export function useJournal({ preview, uid, worldId }: CampaignScope, enabled: boolean, imported?: ReadonlySet<string>) {
  // The campaign boundary is keyed in CampaignJournal. An old campaign's
  // snapshot or in-flight write can only ever update its own store.
  const [journal] = useState(() => journalFor({ preview, uid, worldId }));
  const { store } = journal;
  const state = useStore(store);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled || preview) return;
    let active = true;
    let unsubscribe: (() => void) | undefined;
    const fail = () => {
      if (active) store.setState({ phase: "failed" });
    };
    const timeout = window.setTimeout(fail, 15_000);
    import("@/api/campaignJournal").then(({ watchJournal }) => {
      if (!active) return;
      unsubscribe = watchJournal({ preview, uid, worldId }, (items, incomplete) => {
        if (!active) return;
        window.clearTimeout(timeout);
        store.setState({ saved: new Map(items.map(item => [item.id, item])), phase: "ready", incomplete });
      }, fail);
    }).catch(fail);
    return () => {
      active = false;
      window.clearTimeout(timeout);
      unsubscribe?.();
      // Only unsaved drafts and the selected ID survive a cloud remount.
      store.setState({ saved: new Map(), phase: "loading" });
    };
  }, [attempt, enabled, preview, uid, worldId, store]);

  const [backupFailed, warnBackup] = useState(false);
  useEffect(()=>{
    if(!enabled || state.phase!=="ready" || state.incomplete || state.busy) return;
    const local=vault({uid,worldId,preview});
    const save=()=>local.capture([...state.saved.values()]).then(()=>warnBackup(false),()=>warnBackup(true));
    void save();
    const timer=window.setInterval(save,3600000);
    return ()=>window.clearInterval(timer);
  },[enabled,uid,worldId,preview,state.phase,state.incomplete,state.busy,state.saved]);

  const unsaved = state.drafts.size > 0 || !!state.busy;
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const visible = imported?.size ? { ...state, saved: new Map(
    [...state.saved].filter(([id]) => !imported.has(id) || state.drafts.has(id)),
  ) } : state;
  return { backupFailed, state: visible, journal, retry: () => setAttempt(n => n + 1) };
}

export function useJournalPosition(selected: JournalEntry | undefined, reading: boolean) {
  const spread = useRef<HTMLDivElement>(null);
  const { id, pinned, updatedAt } = selected ?? {};
  // Pinning or saving can move the selected entry across a long index.
  // Leave the list alone while the DM is typing or browsing other rows.
  useLayoutEffect(() => {
    if (id && (!reading || window.matchMedia("(min-width: 980px)").matches)) {
      spread.current?.querySelector(".cj-row[aria-current]")?.scrollIntoView({ block: "nearest" });
    }
  }, [id, reading, pinned, updatedAt]);

  // Opening a page near the bottom of a phone's index should still show
  // its title. Pinning or saving must not jump the editor back to the top.
  useLayoutEffect(() => {
    const root = spread.current;
    if (root && reading && window.matchMedia("(max-width: 979px)").matches) {
      if (root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: "start" });
    }
  }, [id, reading]);
  return spread;
}
