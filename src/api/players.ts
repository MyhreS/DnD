import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  documentId,
  deleteField,
  getDocs,
  onSnapshot,
  query,
  where,
  serverTimestamp,
  runTransaction,
  writeBatch,
  type Timestamp,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "@/lib/firebase";
import { normalizeCard } from "@/lib/character";
import { recoveredCard } from "@/lib/recovery";
import { isPreviewActive, previewCard, previewPartyCards, previewArchive } from "@/dev/preview";
import { isTestEmail } from "@/config";
import type { ArchivedCharacter, HunterCard, SheetData } from "@/types";
import { characterSheetUpdate } from "@/features/hunter/lib/sheetPersistence";
import { insightAwardPatch } from "@/features/hunter/lib/insightAward";

// Characters live in /characters/{id} — a user (ownerUid) can own several.
const charsCol = collection(db, "characters");
const archiveCol = collection(db, "archive");

const realCards = (cards: HunterCard[]) => cards.filter((c) => !isTestEmail(c.ownerEmail));

function ms(v: unknown): number {
  if (typeof v === "number") return v;
  if (v && typeof (v as Timestamp).toMillis === "function") return (v as Timestamp).toMillis();
  return Date.now();
}

export async function saveCharacter(card: HunterCard): Promise<void> {
  await setDoc(doc(charsCol, card.id), card, { merge: true });
}

/** Merge a partial update into a character (owner edits own; DM edits any). */
export async function patchCharacter(id: string, partial: Partial<HunterCard>): Promise<void> {
  if (isPreviewActive()) {
    // Preview mode has no Firestore session — mock-apply the patch to the
    // in-memory store (like playerStore.save / charactersStore.dmPatch do)
    // so Wear/Equip/− respond in preview instead of erroring to the console.
    // Dynamic import: playerStore statically imports this module.
    const { usePlayerStore } = await import("@/features/hunter/store/playerStore");
    usePlayerStore.setState((s) => ({
      characters: s.characters.map((c) => (c.id === id ? normalizeCard({ ...c, ...partial }) : c)),
      card: s.card && s.card.id === id ? normalizeCard({ ...s.card, ...partial }) : s.card,
    }));
    return;
  }
  await setDoc(doc(charsCol, id), partial, { merge: true });
}

/** Per-field paper-sheet autosave: writes ONLY the changed keys, as dotted
 * `sheet.<key>` paths, so two open copies (phone + desktop, or the DM and the
 * owner) merge per field instead of last-writer-wins on the whole map.
 * `mirror` carries the denormalized name/level/background ONLY when those
 * sheet boxes were among the changed keys. Fails (rather than resurrecting)
 * if the doc was deleted meanwhile — updateDoc never creates. */
export async function patchCharacterSheet(
  id: string,
  sheet: SheetData,
  keys: string[],
  mirror: Partial<HunterCard>,
  cardPatch: Partial<HunterCard> = {},
): Promise<void> {
  if (isPreviewActive()) return patchCharacter(id, { ...cardPatch, ...mirror, sheet });
  const update = characterSheetUpdate(sheet, keys, mirror, cardPatch, deleteField(), Date.now());
  await updateDoc(doc(charsCol, id), update);
}

/** Atomically award Insight. Insight is a lifetime total, so levelling never
 * spends or resets it; this only updates the total, and the level earned by it
 * is derived wherever the Hunter is read. */
export async function awardInsight(id: string, delta: number): Promise<void> {
  if (isPreviewActive()) {
    const { usePlayerStore } = await import("@/features/hunter/store/playerStore");
    const card = usePlayerStore.getState().characters.find((entry) => entry.id === id);
    if (!card) return;
    await patchCharacter(id, insightAwardPatch(card, delta));
    return;
  }

  const ref = doc(charsCol, id);
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error("Character no longer exists.");
    const card = normalizeCard(snapshot.data() as HunterCard);
    transaction.update(ref, insightAwardPatch(card, delta));
  });
}

/** Live-subscribe to all characters a user owns. */
export function subscribeMyCharacters(
  ownerUid: string,
  cb: (cards: HunterCard[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  if (isPreviewActive()) {
    cb([previewCard("preview-uid")]);
    return () => {};
  }
  return onSnapshot(
    query(charsCol, where("ownerUid", "==", ownerUid)),
    (snap) => cb(snap.docs.map((d) => normalizeCard({ ...d.data(), id: d.id } as HunterCard))),
    (err) => {
      console.error("Characters subscription failed", err);
      onError?.(err);
    },
  );
}

/** Subscribe to the specific cards linked to this table. */
export function subscribeTableCharacters(ids: string[], receive: (cards: HunterCard[]) => void, fail: () => void) {
  if (isPreviewActive()) {
    receive(previewPartyCards().filter(card => ids.includes(card.id)));
    return () => {};
  }
  const parts = new Map<number, HunterCard[]>();
  const stops: (() => void)[] = [];
  for (let offset = 0; offset < ids.length; offset += 30) {
    const rows = query(charsCol, where(documentId(), "in", ids.slice(offset, offset + 30)));
    stops.push(onSnapshot(rows, snap => {
      parts.set(offset, realCards(snap.docs.map(d => normalizeCard({ ...d.data(), id: d.id } as HunterCard))));
      if (parts.size === stops.length) receive([...parts.values()].flat());
    }, fail));
  }
  return () => stops.forEach(stop => stop());
}

export function subscribeAllCharacters(
  cb: (cards: HunterCard[]) => void,
  onError?: (err: unknown) => void,
  campaignId?: string | null,
): () => void {
  // Preview: the whole sample party (incl. the sheet-only hunter), so the
  // roster / gallery / status board render every flavour of card.
  if (isPreviewActive()) {
    cb(previewPartyCards());
    return () => {};
  }
  const q = campaignId ? query(charsCol, where("campaignId", "==", campaignId)) : charsCol;
  return onSnapshot(
    q,
    (snap) => cb(realCards(snap.docs.map((d) => normalizeCard({ ...d.data(), id: d.id } as HunterCard)))),
    (err) => {
      console.error("Party subscription failed", err);
      onError?.(err);
    },
  );
}

// --- Archive (dead/deleted, recoverable until the game ends) ---

export async function archiveCharacter(
  card: HunterCard,
  reason: ArchivedCharacter["reason"],
  gameId: string | null,
  favorSpent = false,
): Promise<void> {
  const archiveRef = doc(archiveCol);
  const batch = writeBatch(db);
  batch.set(archiveRef, {
    originalUid: card.ownerUid,
    gameId: gameId ?? null,
    reason,
    archivedAt: serverTimestamp(),
    favorSpent,
    card,
  });
  batch.delete(doc(charsCol, card.id));
  await batch.commit();
}

const markGameHunterDeadFn = httpsCallable<{ gameId: string; characterId: string; spendFavor: boolean }, { ok: boolean; favorSpent: boolean; dropsLoot: boolean }>(
  functions,
  "markGameHunterDead",
);
const recoverGameHunterFn = httpsCallable<{ archiveId: string; insight: number }, { ok: boolean; characterId: string }>(
  functions,
  "recoverGameHunter",
);

/** The session DM confirms a Hunter's death in battle. Runs server side: the
 * Hunter belongs to another player, so only the game's DM may archive them. */
export async function markGameHunterDead(gameId: string, characterId: string, spendFavor: boolean) {
  return (await markGameHunterDeadFn({ gameId, characterId, spendFavor })).data;
}

/** The session DM returns a fallen Hunter to play (server side, as above). */
export async function recoverGameHunter(a: ArchivedCharacter): Promise<void> {
  await recoverGameHunterFn({ archiveId: a.id, insight: recoveredCard(a.card).insight ?? 0 });
}

export async function recoverCharacter(a: ArchivedCharacter): Promise<void> {
  await setDoc(doc(charsCol, a.card.id), recoveredCard(a.card));
  await deleteDoc(doc(archiveCol, a.id));
}

export async function purgeArchive(): Promise<void> {
  const snap = await getDocs(archiveCol);
  await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
}

export function subscribeArchive(
  cb: (chars: ArchivedCharacter[]) => void,
  onError?: (err: unknown) => void,
  gameId?: string,
): () => void {
  if (isPreviewActive()) {
    cb(previewArchive());
    return () => {};
  }
  return onSnapshot(
    gameId ? query(archiveCol, where("gameId", "==", gameId)) : archiveCol,
    (snap) =>
      cb(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            originalUid: (data.originalUid as string) ?? "",
            gameId: (data.gameId as string | null) ?? null,
            reason: (data.reason as ArchivedCharacter["reason"]) ?? "deleted",
            archivedAt: ms(data.archivedAt),
            favorSpent: data.favorSpent === true,
            card: normalizeCard(data.card as HunterCard),
          } satisfies ArchivedCharacter;
        }),
      ),
    (err) => {
      console.error("Archive subscription failed", err);
      onError?.(err);
    },
  );
}
