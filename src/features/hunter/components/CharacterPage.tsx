import { useState, type ReactNode } from "react";
import { useUrlState } from "@/hooks/common/useUrlState";
import { useAuthStore } from "@/features/auth/store/authStore";
import { usePlayerStore } from "@/features/hunter/store/playerStore";
import { useEditorIntent } from "../hooks/useEditorIntent";
import { CharacterView } from "./CharacterView";
import { PaperSheetModal } from "./papersheet/PaperSheetModal";
import "./hunter-states.css";
import { emptySheetCard } from "@/lib/character";
import { StatePanel } from "@/components/StatePanel";
import type { HunterCard } from "@/types";

/** The main-menu Hunters page. It ALWAYS lands on the LIST of your hunters —
 * you click a hunter to open the shared app or paper character editor. */
export function CharacterPage() {
  const user = useAuthStore((s) => s.user);
  const characters = usePlayerStore((s) => s.characters);
  const select = usePlayerStore((s) => s.select);
  const status = usePlayerStore((s) => s.status);
  const error = usePlayerStore((s) => s.error);
  const archive = usePlayerStore((s) => s.archive);
  // A local guided-creation draft. It is not written until the player finishes.
  const [sheetDraft, setSheetDraft] = useState<HunterCard | null>(null);
  // Which hunter's sheet is open (detail); null = the list. Nothing opens on
  // mount, so the page always lands on the list — never inside a hunter.
  // In the address (?sheet=<id>) so a reload or app update reopens it.
  const [openId, setOpenId] = useUrlState("sheet");

  function startNew() {
    const d = emptySheetCard({
      ownerUid: user!.uid,
      email: user!.email ?? "",
      displayName: user!.displayName ?? user!.email ?? "Hunter",
    });
    setSheetDraft(d);
  }
  function closeSheetDraft() {
    const d = sheetDraft;
    setSheetDraft(null);
    // Land on the freshly-written hunter's card in the list (don't auto-open it).
    if (d && usePlayerStore.getState().characters.some((c) => c.id === d.id)) select(d.id);
  }
  function openHunter(id: string) {
    select(id);
    setOpenId(id);
  }
  async function deleteOpen(currentCard: HunterCard) {
    return archive(null, currentCard);
  }

  // Main-menu deep links: ?new=1 → a fresh sheet, ?edit=1 → open the selected hunter.
  useEditorIntent({ onNew: startNew, onEdit: () => setOpenId(usePlayerStore.getState().selectedId) });

  let body: ReactNode;

  if (status === "idle" || status === "loading") {
    body = (
      <StatePanel busy className="hunter-state" eyebrow="Your hunters" title="Unrolling your sheets">
        <p>Fetching your hunters from the archive…</p>
      </StatePanel>
    );
  } else if (status === "error") {
    body = (
      <StatePanel
        alert
        className="hunter-state"
        eyebrow="Your hunters"
        title="The archive is silent"
        actions={
          <button type="button" className="btn btn-ghost" onClick={() => user && usePlayerStore.getState().subscribe(user.uid)}>
            Try again
          </button>
        }
      >
        <p>{error ?? "Something went wrong."}</p>
      </StatePanel>
    );
  } else if (characters.length === 0) {
    // No characters at all → the welcome panel.
    body = (
      <StatePanel
        className="hunter-state"
        eyebrow="Your hunters"
        title="No hunter yet"
        actions={<button type="button" className="btn btn-primary" onClick={startNew}>Create hunter</button>}
      >
        <p>Build your hunter with guided creation. Choices and resources save automatically.</p>
      </StatePanel>
    );
  } else {
    body = (
      <CharacterView
        characters={characters}
        openId={openId}
        onOpen={openHunter}
        onBack={() => setOpenId(null)}
        onNew={startNew}
        onDelete={deleteOpen}
      />
    );
  }

  // Once autosave lands the draft in the store, follow the store's copy — a
  // (dev-mode) remount of the modal must reload what was already written, and
  // only a draft NOT yet in the store may create the doc.
  const storeDraft = sheetDraft ? characters.find((c) => c.id === sheetDraft.id) : undefined;
  const draftCard = storeDraft ?? sheetDraft;

  return (
    <>
      {body}
      {draftCard && <PaperSheetModal card={draftCard} create={!storeDraft} onClose={closeSheetDraft} />}
    </>
  );
}
