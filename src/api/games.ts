import {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocFromServer,
  getDocs,
  onSnapshot,
  query,
  where,
  limit,
  serverTimestamp,
  type Timestamp,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "@/lib/firebase";
import type { SessionConflict } from "./campaignAccess";
import type {
  Game,
  GameParticipant,
  GamePhase,
  GameLocation,
  EncounterState,
  HunterCard,
  InventoryEntry,
} from "@/types";
import { emptyEncounter, normalizeEncounterState } from "@/features/play/lib/turnTimer";
import { normalizeShopState } from "@/features/play/lib/shop";

const gamesCol = collection(db, "games");


const createStandaloneSessionFn = httpsCallable<
  { title: string; dmName: string; hunterIds: string[]; worldId: string | null },
  { gameId: string }
>(functions, "createStandaloneGameSession");
const respondToStandaloneInviteFn = httpsCallable<
  { gameId: string; action: "accept" | "decline" },
  { ok: boolean }
>(functions, "respondToStandaloneGameInvite");
const finishStandaloneSessionFn = httpsCallable<
  { gameId: string; endedPhase: GamePhase; endedLocation: GameLocation },
  { ok: boolean }
>(functions, "finishStandaloneGameSession");
const discardStandaloneSessionFn = httpsCallable<{ gameId: string }, { ok: boolean }>(
  functions,
  "discardStandaloneGameSession",
);
const resumeStandaloneSessionFn = httpsCallable<{ gameId: string }, { ok: boolean }>(
  functions, "resumeStandaloneGameSession",
);

function callableError(error: unknown, fallback: string): Error {
  if (error instanceof Error && error.message.trim()) return new Error(error.message);
  return new Error(fallback);
}

/** Coerce a Firestore Timestamp | number | undefined to ms epoch. */
function ms(v: unknown): number {
  if (typeof v === "number") return v;
  if (v && typeof (v as Timestamp).toMillis === "function") return (v as Timestamp).toMillis();
  return 0;
}

function toParticipant(data: Record<string, unknown>, fallbackUid = ""): GameParticipant {
  return {
    uid: (data.uid as string) ?? fallbackUid,
    characterId: (data.characterId as string | null) ?? null,
    playerName: (data.playerName as string | null) ?? null,
    name: (data.name as string) ?? "Hunter",
    classId: (data.classId as string) ?? "",
    subclassId: (data.subclassId as string | null) ?? null,
    className: (data.className as string | null) ?? null,
    level: (data.level as number) ?? 1,
    role: (data.role as GameParticipant["role"]) ?? "player",
    joinedAt: ms(data.joinedAt),
    lastSeen: ms(data.lastSeen),
  };
}

function toGame(id: string, data: Record<string, unknown>): Game {
  return {
    id,
    worldId: typeof data.worldId === "string" ? data.worldId : null,
    worldName: typeof data.worldName === "string" ? data.worldName : null,
    campaignId: (data.campaignId as string | null) ?? null,
    sessionId: (data.sessionId as string | null) ?? null,
    title: (data.title as string) ?? "Session",
    dmUid: (data.dmUid as string) ?? "",
    dmName: (data.dmName as string) ?? "DM",
    participantUids: Array.isArray(data.participantUids) ? (data.participantUids as string[]) : [],
    participantRoster: Array.isArray(data.participantRoster)
      ? (data.participantRoster as Record<string, unknown>[]).map((participant) => toParticipant(participant))
      : [],
    invitedUids: Array.isArray(data.invitedUids) ? (data.invitedUids as string[]) : [],
    inviteRoster: Array.isArray(data.inviteRoster)
      ? (data.inviteRoster as Record<string, unknown>[]).map((participant) => toParticipant(participant))
      : [],
    attendeeRoster: Array.isArray(data.attendeeRoster)
      ? (data.attendeeRoster as Record<string, unknown>[]).map((participant) => toParticipant(participant))
      : undefined,
    status: (data.status as Game["status"]) ?? "lobby",
    phase: (data.phase as GamePhase) ?? "exploration",
    location: (data.location as GameLocation) ?? "wild",
    combat: normalizeEncounterState(data.combat),
    shop: normalizeShopState(data.shop),
    sandbox: (data.sandbox as boolean) ?? false,
    clockRunning: (data.clockRunning as boolean) ?? false,
    clockStartedAt: data.clockStartedAt ? ms(data.clockStartedAt) : null,
    clockElapsedMs: Math.max(0, (data.clockElapsedMs as number) ?? 0),
    createdAt: ms(data.createdAt),
    startedAt: data.startedAt ? ms(data.startedAt) : null,
    endedAt: data.endedAt ? ms(data.endedAt) : null,
    endedPhase: (data.endedPhase as GamePhase | null) ?? null,
    endedLocation: (data.endedLocation as GameLocation | null) ?? null,
  };
}

/** Sessions visible to a user: ones they run plus ones a DM invited them to.
 * Three simple queries avoid a composite index; their snapshots are merged and
 * de-duplicated on the client. */
export function subscribeUserGames(
  uid: string,
  cb: (games: Game[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  let owned: Game[] | undefined;
  let invited: Game[] | undefined;
  let pending: Game[] | undefined;
  const emit = () => {
    // A bookmark for a joined campaign may arrive in the second snapshot.
    if (!owned || !invited || !pending) return;
    const merged = new Map<string, Game>();
    // The two membership queries can report the same handoff in either order.
    // An old invitation must never overwrite a newly joined seat.
    [...pending, ...invited, ...owned].forEach((game) => merged.set(game.id, game));
    cb([...merged.values()].sort((a, b) => b.createdAt - a.createdAt));
  };
  const fail = (err: unknown) => {
    console.error("User games subscription failed", err);
    onError?.(err);
  };
  const unsubs = [
    onSnapshot(query(gamesCol, where("dmUid", "==", uid)), (snap) => {
      owned = snap.docs.map((item) => toGame(item.id, item.data()));
      emit();
    }, fail),
    onSnapshot(query(gamesCol, where("participantUids", "array-contains", uid)), (snap) => {
      invited = snap.docs.map((item) => toGame(item.id, item.data()));
      emit();
    }, fail),
    onSnapshot(query(gamesCol, where("invitedUids", "array-contains", uid), limit(50)), (snap) => {
      pending = snap.docs.map((item) => toGame(item.id, item.data()));
      emit();
    }, fail),
  ];
  return () => unsubs.forEach((unsubscribe) => unsubscribe());
}

/** A missing list row can mean the invitation disappeared just before the
 * membership listener caught up. Verify the saved link against the server. */
export async function hasSessionSeat(id: string, uid: string, worldId?: string): Promise<boolean> {
  if (!id || id.includes("/") || !uid) return false;
  try {
    const game = (await getDocFromServer(doc(gamesCol, id))).data();
    if (!game) return false;
    if (worldId) return game.dmUid === uid && game.worldId === worldId;
    return game.dmUid === uid || (Array.isArray(game.participantUids) && game.participantUids.includes(uid));
  } catch (error) {
    if ((error as { code?: string })?.code === "permission-denied") return false;
    throw error;
  }
}

/** Live-subscribe to a campaign's games (newest first, sorted client-side to
 * avoid a composite index). The store derives the current/last game. */
export function subscribeGames(
  campaignId: string,
  cb: (games: Game[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const q = query(gamesCol, where("campaignId", "==", campaignId), limit(50));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => toGame(d.id, d.data())).sort((a, b) => b.createdAt - a.createdAt)),
    (err) => {
      console.error("Games subscription failed", err);
      onError?.(err);
    },
  );
}

export interface CreateGameInput {
  worldId?: string | null;
  campaignId: string | null;
  sessionId: string | null;
  title: string;
  dmUid: string;
  dmName: string;
  sandbox?: boolean;
}

export async function createGame(input: CreateGameInput): Promise<string> {
  const ref = await addDoc(gamesCol, {
    campaignId: input.campaignId ?? null,
    sessionId: input.sessionId,
    title: input.title,
    dmUid: input.dmUid,
    dmName: input.dmName,
    participantUids: [],
    participantRoster: [],
    invitedUids: [],
    inviteRoster: [],
    status: "lobby",
    phase: "exploration",
    location: "wild",
    combat: emptyEncounter(),
    sandbox: input.sandbox ?? false,
    clockRunning: false,
    clockStartedAt: null,
    clockElapsedMs: 0,
    createdAt: serverTimestamp(),
    startedAt: null,
    endedAt: null,
    endedPhase: null,
    endedLocation: null,
  });
  return ref.id;
}

/** Hunters take their own seats as they open the campaign. */
export async function createGameSession(input: CreateGameInput): Promise<string> {
  if (!input.worldId || input.campaignId !== null) throw new Error("Choose a saved campaign.");
  try {
    const result = await createStandaloneSessionFn({
      title: input.title.trim().slice(0, 80),
      dmName: input.dmName,
      hunterIds: [],
      worldId: input.worldId ?? null,
    });
    return result.data.gameId;
  } catch (error) {
    throw callableError(error, "Could not create the session.");
  }
}

export async function respondToGameInvite(gameId: string, action: "accept" | "decline"): Promise<void> {
  try {
    await respondToStandaloneInviteFn({ gameId, action });
  } catch (error) {
    throw callableError(error, `Could not ${action} that session request.`);
  }
}

export async function finishGameSession(game: Game): Promise<void> {
  try {
    await finishStandaloneSessionFn({
      gameId: game.id,
      endedPhase: game.phase,
      endedLocation: game.location ?? "wild",
    });
  } catch (error) {
    throw callableError(error, "Could not end the session.");
  }
}

export async function resumeGameSession(gameId: string): Promise<void> {
  try {
    await resumeStandaloneSessionFn({ gameId });
  } catch (error) {
    throw callableError(error, "Could not resume the session.");
  }
}

export async function discardGameSession(gameId: string): Promise<void> {
  try {
    await discardStandaloneSessionFn({ gameId });
  } catch (error) {
    throw callableError(error, "Could not discard the session.");
  }
}

/** Frees the DM's seat held by a session in another campaign: a started one
 * is ended and kept in history, an unstarted lobby is discarded. */
export async function endConflictingSession(conflict: SessionConflict): Promise<void> {
  try {
    if (conflict.started) {
      await finishStandaloneSessionFn({ gameId: conflict.gameId, endedPhase: conflict.phase, endedLocation: conflict.location });
    } else {
      await discardStandaloneSessionFn({ gameId: conflict.gameId });
    }
  } catch (error) {
    throw callableError(error, "Could not end that session.");
  }
}

export async function startGame(gameId: string): Promise<void> {
  const now = Date.now();
  await updateDoc(doc(gamesCol, gameId), {
    status: "active",
    startedAt: serverTimestamp(),
    clockRunning: true,
    clockStartedAt: now,
  });
}

export async function setGamePhase(gameId: string, phase: GamePhase): Promise<void> {
  await updateDoc(doc(gamesCol, gameId), { phase });
}

/** Set where the party is — drives rest outcomes (see GameLocation). */
export async function setGameLocation(gameId: string, location: GameLocation): Promise<void> {
  await updateDoc(doc(gamesCol, gameId), { location });
}

/** Set the live combat encounter state (round / whose turn / active). */
export async function setGameCombat(gameId: string, combat: EncounterState): Promise<void> {
  await updateDoc(doc(gamesCol, gameId), { combat });
}

export async function endGame(
  gameId: string,
  endedPhase: GamePhase,
  endedLocation?: GameLocation,
  gameClock?: Game,
): Promise<void> {
  const elapsed = gameClock
    ? gameClock.clockElapsedMs + (gameClock.clockRunning && gameClock.clockStartedAt ? Math.max(0, Date.now() - gameClock.clockStartedAt) : 0)
    : undefined;
  await updateDoc(doc(gamesCol, gameId), {
    status: "ended",
    endedAt: serverTimestamp(),
    endedPhase,
    endedLocation: endedLocation ?? null,
    clockRunning: false,
    clockStartedAt: null,
    ...(elapsed === undefined ? {} : { clockElapsedMs: elapsed }),
  });
}

/** Delete a game and all its participants (used to clean up sandbox runs). */
export async function deleteGame(gameId: string): Promise<void> {
  const childCollections = ["participants", "combatants", "battleView", "loot", "notes"];
  const snapshots = await Promise.all(childCollections.map((name) => getDocs(collection(db, "games", gameId, name))));
  await Promise.all(snapshots.flatMap((snap) => snap.docs.map((item) => deleteDoc(item.ref))));
  await deleteDoc(doc(gamesCol, gameId));
}

// --- Participants / presence ---

function participantsCol(gameId: string) {
  return collection(db, "games", gameId, "participants");
}

export interface JoinInput {
  uid: string;
  characterId?: string | null;
  playerName?: string | null;
  name: string;
  classId: string;
  subclassId?: string | null;
  /** Sheet hunters: the sheet's free-text class line (classId stays ""). */
  className?: string | null;
  level: number;
  role: GameParticipant["role"];
}

export async function joinGame(gameId: string, p: JoinInput): Promise<void> {
  await setDoc(
    doc(participantsCol(gameId), p.uid),
    {
      uid: p.uid,
      characterId: p.characterId ?? null,
      playerName: p.playerName ?? null,
      name: p.name,
      classId: p.classId,
      subclassId: p.subclassId ?? null,
      className: p.className ?? null,
      level: p.level,
      role: p.role,
      joinedAt: serverTimestamp(),
      lastSeen: serverTimestamp(),
    },
    { merge: true },
  );
}

/** Seed a sandbox/"Test Run" campaign's bot hunters as participants when a game
 * begins, so the lobby/play views look populated. Bots never act. */
export async function seedSandboxParticipants(gameId: string, campaignId: string): Promise<void> {
  const charsCol = collection(db, "characters");
  const snap = await getDocs(query(charsCol, where("campaignId", "==", campaignId)));
  await Promise.all(
    snap.docs.map((d) => {
      const c = d.data() as HunterCard;
      if (!c.ownerUid?.startsWith("bot-") || !c.classId) return Promise.resolve();
      return joinGame(gameId, {
        uid: c.ownerUid,
        name: c.name,
        classId: c.classId,
        subclassId: c.subclassId ?? null,
        level: c.level,
        role: "player",
      });
    }),
  );
}

export async function leaveGame(gameId: string, uid: string): Promise<void> {
  await deleteDoc(doc(participantsCol(gameId), uid));
}

// --- Dropped loot (a dead hunter's items) ---

function lootCol(gameId: string) {
  return collection(db, "games", gameId, "loot");
}

export interface LootInput {
  fromUid: string;
  fromName: string;
  items: InventoryEntry[];
  coins: number;
  /** True when a living hunter dropped this (vs. a fallen hunter's remains). */
  dropped?: boolean;
}

export async function createLoot(gameId: string, pile: LootInput): Promise<void> {
  if (pile.items.length === 0 && pile.coins <= 0) return; // nothing to drop
  await addDoc(lootCol(gameId), {
    ...pile,
    dropped: pile.dropped ?? false,
    status: "unclaimed",
    claimedByUid: null,
    claimedByName: null,
    createdAt: serverTimestamp(),
  });
}

/** Remove a fallen hunter's still-unclaimed remains. core-rulebook.txt
 * [page 45]: a Hunter who returns brings "everything you were wearing or
 * carrying when you died" back with them, so the pile their death dropped must
 * not also stay on the loot feed as a duplicate. Anything a player already
 * claimed is left alone. */
export async function clearFallenLoot(gameId: string, fromUid: string): Promise<void> {
  const snap = await getDocs(lootCol(gameId));
  await Promise.all(
    snap.docs
      .filter((d) => d.data().fromUid === fromUid && d.data().dropped !== true && d.data().status === "unclaimed")
      .map((d) => deleteDoc(d.ref)),
  );
}

export async function purgeLoot(gameId: string): Promise<void> {
  const snap = await getDocs(lootCol(gameId));
  await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
}

export function subscribeParticipants(
  gameId: string,
  cb: (parts: GameParticipant[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  return onSnapshot(
    participantsCol(gameId),
    (snap) =>
      cb(
        snap.docs.map((d) => toParticipant(d.data(), d.id)),
      ),
    (err) => {
      console.error("Participants subscription failed", err);
      onError?.(err);
    },
  );
}
