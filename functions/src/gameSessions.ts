import {
  FieldValue,
  getFirestore,
  type DocumentData,
  type DocumentReference,
  type Transaction,
} from "firebase-admin/firestore";
import { logger } from "firebase-functions/v2";
import { HttpsError, onCall, type CallableRequest } from "firebase-functions/v2/https";

import { priceInGold, receiveItem, sameOffer, sessionShop } from "./sessionShop";

const CALLABLE_OPTIONS = { region: "europe-west1", maxInstances: 5 } as const;
const PHASES = new Set(["exploration", "combat", "short_rest", "long_rest"]);
const LOCATIONS = new Set(["lodge", "safe", "wild"]);
const LOOT_CATEGORIES = new Set(["Weapon", "Armor", "Gear"]);
const CARRY_CATEGORIES = new Set(["Insignificant", "Significant", "Oversized"]);

interface ParticipantSnapshot {
  uid: string;
  characterId: string;
  playerName: string;
  name: string;
  classId: string;
  subclassId: string | null;
  className: string | null;
  level: number;
  role: "player";
  joinedAt: number;
  lastSeen: number;
}

function requireUid(request: CallableRequest): string {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in first.");
  return uid;
}

function cleanString(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function cleanStringList(value: unknown, max = 41): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is string => typeof item === "string" && item.length > 0))].slice(0, max);
}

function recordId(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(value);
}

function checkRoom(size: number) {
  if (size > 40) throw new HttpsError("failed-precondition", "Keep the table to 40 Hunters, including invitations.");
}

function participantFrom(id: string, data: DocumentData): ParticipantSnapshot {
  const now = Date.now();
  const sheet = data.sheet && typeof data.sheet === "object" ? data.sheet as DocumentData : {};
  return {
    uid: String(data.ownerUid ?? ""),
    characterId: id,
    playerName: cleanString(data.ownerName || data.ownerEmail || "Player", 100),
    name: cleanString(data.name || "Hunter", 100),
    classId: cleanString(data.classId, 80),
    subclassId: cleanString(data.subclassId, 80) || null,
    className: cleanString(sheet.class, 100) || null,
    level: Math.max(1, Math.min(20, Number(data.level) || 1)),
    role: "player",
    joinedAt: now,
    lastSeen: now,
  };
}

function millis(value: unknown): number {
  if (typeof value === "number") return value;
  if (value && typeof (value as { toMillis?: unknown }).toMillis === "function") {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function seatRefs(db: FirebaseFirestore.Firestore, uids: string[]): DocumentReference[] {
  return uids.map((uid) => db.doc(`activeGameSeats/${uid}`));
}

async function releaseSeats(
  tx: Transaction,
  refs: DocumentReference[],
  gameId: string,
): Promise<void> {
  const snapshots = await Promise.all(refs.map((ref) => tx.get(ref)));
  for (const snapshot of snapshots) {
    if (snapshot.exists && snapshot.data()?.gameId === gameId) tx.delete(snapshot.ref);
  }
}

function activeSeatUids(game: DocumentData): string[] {
  const recorded = cleanStringList(game.seatUids);
  if (recorded.length > 0) return recorded;
  return cleanStringList([game.dmUid, ...(Array.isArray(game.participantUids) ? game.participantUids : [])]);
}

function attendeeRoster(game: DocumentData, current: ParticipantSnapshot[]): ParticipantSnapshot[] {
  const saved = Array.isArray(game.attendeeRoster) ? game.attendeeRoster as ParticipantSnapshot[] : current;
  const byUid = new Map(saved.map((participant) => [participant.uid, participant]));
  current.forEach((participant) => byUid.set(participant.uid, participant));
  return [...byUid.values()];
}

function readRoster(value: unknown): ParticipantSnapshot[] {
  return Array.isArray(value) ? value as ParticipantSnapshot[] : [];
}

function withoutUid(value: unknown, uid: string): ParticipantSnapshot[] {
  return readRoster(value).filter((participant) => participant.uid !== uid);
}

function finiteNumber(value: unknown, min: number, max: number, fallback = 0): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function sessionItem(raw: unknown, id: string): DocumentData {
  const input = raw && typeof raw === "object" ? raw as DocumentData : {};
  const name = cleanString(input.name, 100);
  const category = cleanString(input.category, 20);
  const carry = cleanString(input.carry, 20);
  if (!name || !LOOT_CATEGORIES.has(category) || !CARRY_CATEGORIES.has(carry)) {
    throw new HttpsError("invalid-argument", "The item name, type, and carrying category are required.");
  }
  const item: DocumentData = {
    id: `session-${id}`,
    name,
    category,
    carry,
    weightLb: finiteNumber(input.weightLb, 0, 999, 0),
    source: "found",
    unique: true,
  };
  const note = cleanString(input.note, 1000);
  if (note) item.note = note;
  if (category === "Armor") {
    const armorCategory = cleanString(input.armorCategory, 30);
    if (!(armorCategory === "Main Armor" || armorCategory === "Add-on Armor")) {
      throw new HttpsError("invalid-argument", "Choose a valid armor type.");
    }
    item.armorCategory = armorCategory;
    item.acValue = Math.floor(finiteNumber(input.acValue, 0, 30, armorCategory === "Main Armor" ? 10 : 0));
  }
  if (category === "Weapon") {
    const attackBonus = cleanString(input.attackBonus, 80);
    const damage = cleanString(input.damage, 120);
    const weaponNotes = cleanString(input.weaponNotes || input.note, 1000);
    if (attackBonus) item.attackBonus = attackBonus;
    if (damage) item.damage = damage;
    if (weaponNotes) item.weaponNotes = weaponNotes;
  }
  return item;
}

export const createStandaloneGameSession = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireUid(request);
  const title = cleanString(request.data?.title, 80);
  const dmName = cleanString(request.data?.dmName, 100) || "DM";
  const hunterIds = cleanStringList(request.data?.hunterIds);
  checkRoom(hunterIds.length);
  if (!hunterIds.every(recordId)) throw new HttpsError("invalid-argument", "Choose a saved Hunter.");
  const worldId: unknown = request.data?.worldId ?? null;
  if (worldId !== null && (request.auth?.token.email_verified !== true
    || typeof worldId !== "string" || !/^[A-Za-z0-9]{20}$/.test(worldId))) {
    throw new HttpsError("invalid-argument", "Choose one of your saved campaigns.");
  }
  if (!title) throw new HttpsError("invalid-argument", "A session name is required.");

  const db = getFirestore();
  const gameRef = db.collection("games").doc();
  await db.runTransaction(async (tx) => {
    // Only the owner can create a session in their campaign. The title is
    // public to the invited table, so take it from the saved document.
    const worldName = worldId === null ? null : cleanString(
      (await tx.get(db.collection("users").doc(uid).collection("worlds").doc(worldId))).get("name"), 80,
    );
    if (worldId !== null && !worldName) {
      throw new HttpsError("not-found", "Choose one of your saved campaigns.");
    }
    const hunterRefs = hunterIds.map((id) => db.doc(`characters/${id}`));
    const hunterSnapshots = await Promise.all(hunterRefs.map((ref) => tx.get(ref)));
    const participants = new Map<string, ParticipantSnapshot>();
    for (const snapshot of hunterSnapshots) {
      if (!snapshot.exists) throw new HttpsError("not-found", "One of the selected Hunters no longer exists.");
      const participant = participantFrom(snapshot.id, snapshot.data()!);
      if (!recordId(participant.uid)) throw new HttpsError("failed-precondition", "A selected Hunter has no owner.");
      if (participant.uid === uid) {
        throw new HttpsError("failed-precondition", "The session creator cannot also join as a player.");
      }
      participants.set(participant.uid, participant);
    }

    const candidates = [...participants.values()];
    const candidateUids = candidates.map((participant) => participant.uid);
    const refs = seatRefs(db, [uid, ...candidateUids]);
    const seatSnapshots = await Promise.all(refs.map((ref) => tx.get(ref)));
    const dmSeat = seatSnapshots[0];
    if (dmSeat.exists && dmSeat.data()?.gameId !== gameRef.id) {
      throw new HttpsError("failed-precondition", "End or discard your current session before creating another one.");
    }
    const activeRoster: ParticipantSnapshot[] = [];
    const inviteRoster: ParticipantSnapshot[] = [];
    candidates.forEach((participant, index) => {
      const seat = seatSnapshots[index + 1];
      if (!seat.exists || seat.data()?.gameId === gameRef.id) {
        activeRoster.push(participant);
      } else if (seat.data()?.role === "player") {
        inviteRoster.push(participant);
      } else {
        throw new HttpsError("failed-precondition", `${participant.playerName} is currently running another session.`);
      }
    });
    const activeUids = [uid, ...activeRoster.map((participant) => participant.uid)];

    tx.create(gameRef, {
      campaignId: null,
      ...(worldId && { worldId, worldName }),
      sessionId: null,
      title,
      dmUid: uid,
      dmName,
      participantUids: activeRoster.map((participant) => participant.uid),
      participantRoster: activeRoster,
      invitedUids: inviteRoster.map((participant) => participant.uid),
      inviteRoster,
      attendeeRoster: activeRoster,
      seatUids: activeUids,
      status: "lobby",
      phase: "exploration",
      location: "wild",
      combat: {
        active: false,
        round: 0,
        turnId: null,
        designatedWardenId: null,
        timerPhase: "idle",
        timerEndsAt: null,
        pausedRemainingMs: null,
      },
      sandbox: false,
      clockRunning: false,
      clockStartedAt: null,
      clockElapsedMs: 0,
      createdAt: FieldValue.serverTimestamp(),
      startedAt: null,
      endedAt: null,
      endedPhase: null,
      endedLocation: null,
    });
    seatRefs(db, activeUids).forEach((ref, index) => tx.create(ref, {
      uid: ref.id,
      gameId: gameRef.id,
      role: index === 0 ? "dm" : "player",
      reservedAt: FieldValue.serverTimestamp(),
    }));
  });
  return { gameId: gameRef.id };
});

export const addStandaloneGameParticipant = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireUid(request);
  const gameId = cleanString(request.data?.gameId, 120);
  const characterId = cleanString(request.data?.characterId, 120);
  const invite = request.data?.invite === true;
  if (!recordId(gameId) || !recordId(characterId)) throw new HttpsError("invalid-argument", "Choose a session and a Hunter.");

  const db = getFirestore();
  const pending = await db.runTransaction(async (tx) => {
    const gameRef = db.doc(`games/${gameId}`);
    const characterRef = db.doc(`characters/${characterId}`);
    const [gameSnapshot, characterSnapshot] = await Promise.all([tx.get(gameRef), tx.get(characterRef)]);
    if (!gameSnapshot.exists) throw new HttpsError("not-found", "Session not found.");
    if (!characterSnapshot.exists) throw new HttpsError("not-found", "Hunter not found.");
    const game = gameSnapshot.data()!;
    if (game.campaignId != null) throw new HttpsError("failed-precondition", "This is not a standalone session.");
    if (game.dmUid !== uid) throw new HttpsError("permission-denied", "Only the session creator can add players.");
    if (game.status === "ended") throw new HttpsError("failed-precondition", "This session has ended.");
    if (game.combat?.active === true) throw new HttpsError("failed-precondition", "End the current battle before changing players.");

    const participant = participantFrom(characterSnapshot.id, characterSnapshot.data()!);
    if (!recordId(participant.uid) || participant.uid === uid) {
      throw new HttpsError("failed-precondition", "The session creator cannot also join as a player.");
    }
    const seatRef = db.doc(`activeGameSeats/${participant.uid}`);
    const seatSnapshot = await tx.get(seatRef);

    const current = readRoster(game.participantRoster);
    const others = withoutUid(game.inviteRoster, participant.uid);
    if (invite && current.some(player => player.uid === participant.uid)) {
      throw new HttpsError("failed-precondition", "This player has already joined.");
    }
    const roster = [...current.filter((item) => item.uid !== participant.uid), participant];
    checkRoom(roster.length + others.length);
    const pending = seatSnapshot.exists && seatSnapshot.data()?.gameId !== gameId;
    if (pending || invite) {
      if (pending && seatSnapshot.data()?.role !== "player") {
        throw new HttpsError("failed-precondition", `${participant.playerName} is currently running another session.`);
      }
      const invites = [...others, participant];
      tx.update(gameRef, {
        invitedUids: invites.map((item) => item.uid),
        inviteRoster: invites,
      });
      return true;
    }
    const seats = cleanStringList([...(Array.isArray(game.seatUids) ? game.seatUids : [uid]), participant.uid]);
    tx.update(gameRef, {
      participantUids: roster.map((item) => item.uid),
      participantRoster: roster,
      invitedUids: cleanStringList(game.invitedUids).filter((item) => item !== participant.uid),
      inviteRoster: withoutUid(game.inviteRoster, participant.uid),
      attendeeRoster: attendeeRoster(game, roster),
      seatUids: seats,
    });
    tx.set(seatRef, {
      uid: participant.uid,
      gameId,
      role: "player",
      reservedAt: FieldValue.serverTimestamp(),
    });
    return false;
  });
  return { ok: true, pending };
});

export const removeStandaloneGameParticipant = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireUid(request);
  const gameId = cleanString(request.data?.gameId, 120);
  const participantUid = cleanString(request.data?.uid, 128);
  if (!recordId(gameId) || !recordId(participantUid)) throw new HttpsError("invalid-argument", "Choose a session and a player.");

  const db = getFirestore();
  await db.runTransaction(async (tx) => {
    const gameRef = db.doc(`games/${gameId}`);
    const gameSnapshot = await tx.get(gameRef);
    if (!gameSnapshot.exists) throw new HttpsError("not-found", "Session not found.");
    const game = gameSnapshot.data()!;
    if (game.campaignId != null) throw new HttpsError("failed-precondition", "This is not a standalone session.");
    if (game.dmUid !== uid) throw new HttpsError("permission-denied", "Only the session creator can remove players.");
    if (game.status === "ended") throw new HttpsError("failed-precondition", "This session has ended.");
    if (game.combat?.active === true) throw new HttpsError("failed-precondition", "End the current battle before changing players.");
    if (participantUid === uid) throw new HttpsError("failed-precondition", "The session creator is not a player seat.");

    const seatRef = db.doc(`activeGameSeats/${participantUid}`);
    const seatSnapshot = await tx.get(seatRef);
    const current = readRoster(game.participantRoster);
    const roster = current.filter((item) => item.uid !== participantUid);
    tx.update(gameRef, {
      participantUids: roster.map((item) => item.uid),
      participantRoster: roster,
      invitedUids: cleanStringList(game.invitedUids).filter((item) => item !== participantUid),
      inviteRoster: withoutUid(game.inviteRoster, participantUid),
      seatUids: activeSeatUids(game).filter((seatUid) => seatUid !== participantUid),
    });
    if (seatSnapshot.exists && seatSnapshot.data()?.gameId === gameId) tx.delete(seatRef);
  });
  return { ok: true };
});

export const respondToStandaloneGameInvite = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireUid(request);
  const gameId = cleanString(request.data?.gameId, 120);
  const action = cleanString(request.data?.action, 20);
  if (!recordId(gameId) || !(action === "accept" || action === "decline")) {
    throw new HttpsError("invalid-argument", "Choose whether to accept or decline the session request.");
  }

  const db = getFirestore();
  await db.runTransaction(async (tx) => {
    const targetRef = db.doc(`games/${gameId}`);
    const seatRef = db.doc(`activeGameSeats/${uid}`);
    const [targetSnapshot, seatSnapshot] = await Promise.all([tx.get(targetRef), tx.get(seatRef)]);
    if (!targetSnapshot.exists) throw new HttpsError("not-found", "That session no longer exists.");
    const target = targetSnapshot.data()!;
    const invitation = readRoster(target.inviteRoster).find((participant) => participant.uid === uid);
    if (!invitation || !cleanStringList(target.invitedUids).includes(uid)) {
      throw new HttpsError("not-found", "That session request is no longer available.");
    }

    const targetInvites = withoutUid(target.inviteRoster, uid);
    const targetInvitedUids = cleanStringList(target.invitedUids).filter((item) => item !== uid);
    if (action === "decline") {
      tx.update(targetRef, { invitedUids: targetInvitedUids, inviteRoster: targetInvites });
      return;
    }
    if (target.campaignId != null || target.status === "ended") {
      throw new HttpsError("failed-precondition", "That session is no longer accepting players.");
    }
    if (target.combat?.active === true) {
      throw new HttpsError("failed-precondition", "Wait until that session's current battle is finished before joining.");
    }
    if (!recordId(invitation.characterId) ||
      (await tx.get(db.collection("characters").doc(invitation.characterId))).get("ownerUid") !== uid) {
      throw new HttpsError("failed-precondition", "This Hunter is no longer available. Ask the DM to invite another Hunter.");
    }
    checkRoom(withoutUid(target.participantRoster, uid).length + 1);

    const currentGameId = seatSnapshot.exists ? cleanString(seatSnapshot.data()?.gameId, 120) : "";
    let currentRef: DocumentReference | null = null;
    let current: DocumentData | null = null;
    if (currentGameId && currentGameId !== gameId) {
      if (seatSnapshot.data()?.role !== "player") {
        throw new HttpsError("failed-precondition", "End or discard the session you are running before joining another one.");
      }
      currentRef = db.doc(`games/${currentGameId}`);
      const currentSnapshot = await tx.get(currentRef);
      if (currentSnapshot.exists) current = currentSnapshot.data()!;
      if (current?.combat?.active === true) {
        throw new HttpsError("failed-precondition", "Finish the current battle before switching sessions.");
      }
    }

    if (currentRef && current && current.status !== "ended") {
      const currentRoster = withoutUid(current.participantRoster, uid);
      tx.update(currentRef, {
        participantUids: currentRoster.map((participant) => participant.uid),
        participantRoster: currentRoster,
        seatUids: activeSeatUids(current).filter((seatUid) => seatUid !== uid),
      });
    }

    const targetRoster = [...withoutUid(target.participantRoster, uid), invitation];
    tx.update(targetRef, {
      participantUids: targetRoster.map((participant) => participant.uid),
      participantRoster: targetRoster,
      invitedUids: targetInvitedUids,
      inviteRoster: targetInvites,
      attendeeRoster: attendeeRoster(target, targetRoster),
      seatUids: cleanStringList([...activeSeatUids(target), uid]),
    });
    tx.set(seatRef, {
      uid,
      gameId,
      role: "player",
      reservedAt: FieldValue.serverTimestamp(),
    });
  });
  return { ok: true };
});

export const createStandaloneGameLoot = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireUid(request);
  const gameId = cleanString(request.data?.gameId, 120);
  if (!gameId) throw new HttpsError("invalid-argument", "gameId is required.");
  const db = getFirestore();
  const gameRef = db.doc(`games/${gameId}`);
  const lootRef = gameRef.collection("loot").doc();
  const item = sessionItem(request.data?.item, lootRef.id);
  await db.runTransaction(async (tx) => {
    const gameSnapshot = await tx.get(gameRef);
    if (!gameSnapshot.exists) throw new HttpsError("not-found", "Session not found.");
    const game = gameSnapshot.data()!;
    if (game.campaignId != null) throw new HttpsError("failed-precondition", "Session items are available in standalone games.");
    if (game.dmUid !== uid) throw new HttpsError("permission-denied", "Only the session DM can create items.");
    if (game.status !== "active") throw new HttpsError("failed-precondition", "Start the session before creating loot.");
    tx.create(lootRef, {
      item,
      status: "available",
      createdAt: FieldValue.serverTimestamp(),
      claimedAt: null,
      claimedByUid: null,
      claimedByCharacterId: null,
      claimedByName: null,
    });
  });
  return { lootId: lootRef.id };
});

export const claimStandaloneGameLoot = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireUid(request);
  const gameId = cleanString(request.data?.gameId, 120);
  const lootId = cleanString(request.data?.lootId, 120);
  const characterId = cleanString(request.data?.characterId, 120);
  if (!gameId || !lootId || !characterId) throw new HttpsError("invalid-argument", "gameId, lootId, and characterId are required.");

  const db = getFirestore();
  const gameRef = db.doc(`games/${gameId}`);
  const lootRef = db.doc(`games/${gameId}/loot/${lootId}`);
  const characterRef = db.doc(`characters/${characterId}`);
  await db.runTransaction(async (tx) => {
    const [gameSnapshot, lootSnapshot, characterSnapshot] = await Promise.all([
      tx.get(gameRef), tx.get(lootRef), tx.get(characterRef),
    ]);
    if (!gameSnapshot.exists || !lootSnapshot.exists) throw new HttpsError("not-found", "That item is no longer available.");
    if (!characterSnapshot.exists) throw new HttpsError("not-found", "Your Hunter no longer exists.");
    const game = gameSnapshot.data()!;
    const loot = lootSnapshot.data()!;
    const character = characterSnapshot.data()!;
    if (game.campaignId != null) throw new HttpsError("failed-precondition", "Session items are available in standalone games.");
    if (game.status !== "active") throw new HttpsError("failed-precondition", "Items can only be taken during an active session.");
    if (!Array.isArray(game.participantUids) || !game.participantUids.includes(uid)) {
      throw new HttpsError("permission-denied", "You are not a player in this session.");
    }
    const roster = Array.isArray(game.participantRoster) ? game.participantRoster as ParticipantSnapshot[] : [];
    if (!roster.some((participant) => participant.uid === uid && participant.characterId === characterId)) {
      throw new HttpsError("permission-denied", "That Hunter is not your active session character.");
    }
    if (character.ownerUid !== uid) throw new HttpsError("permission-denied", "You do not own that Hunter.");
    if (loot.status !== "available") throw new HttpsError("already-exists", "Another Hunter already took that item.");
    const item = loot.item && typeof loot.item === "object" ? loot.item as DocumentData : null;
    if (!item?.id || !item?.name) throw new HttpsError("data-loss", "The item definition is incomplete.");

    const customItems = Array.isArray(character.customItems) ? character.customItems as DocumentData[] : [];
    const nextCustomItems = [...customItems.filter((entry) => entry.id !== item.id), item];
    const patch: DocumentData = { customItems: nextCustomItems };
    if (item.category !== "Armor") patch.inventory = receiveItem(character.inventory, item.id);
    tx.update(characterRef, patch);
    tx.update(lootRef, {
      status: "claimed",
      claimedAt: FieldValue.serverTimestamp(),
      claimedByUid: uid,
      claimedByCharacterId: characterId,
      claimedByName: cleanString(character.name, 100) || "Hunter",
    });
  });
  return { ok: true };
});

export const finishStandaloneGameSession = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireUid(request);
  const gameId = cleanString(request.data?.gameId, 120);
  const endedPhase = cleanString(request.data?.endedPhase, 30);
  const endedLocation = cleanString(request.data?.endedLocation, 30);
  if (!gameId) throw new HttpsError("invalid-argument", "gameId is required.");
  if (!PHASES.has(endedPhase)) throw new HttpsError("invalid-argument", "Invalid game phase.");
  if (!LOCATIONS.has(endedLocation)) throw new HttpsError("invalid-argument", "Invalid game location.");

  const db = getFirestore();
  await db.runTransaction(async (tx) => {
    const gameRef = db.doc(`games/${gameId}`);
    const gameSnapshot = await tx.get(gameRef);
    if (!gameSnapshot.exists) throw new HttpsError("not-found", "Session not found.");
    const game = gameSnapshot.data()!;
    if (game.campaignId != null) throw new HttpsError("failed-precondition", "This is not a standalone session.");
    if (game.dmUid !== uid) throw new HttpsError("permission-denied", "Only the session creator can end it.");
    if (game.status === "ended") return;
    if (game.status !== "active") {
      throw new HttpsError("failed-precondition", "An unstarted session should be discarded instead.");
    }

    const uids = activeSeatUids(game);
    const refs = seatRefs(db, uids);
    await releaseSeats(tx, refs, gameId);
    const elapsed = Math.max(0, Number(game.clockElapsedMs) || 0)
      + (game.clockRunning && game.clockStartedAt ? Math.max(0, Date.now() - millis(game.clockStartedAt)) : 0);
    const combat = game.combat && typeof game.combat === "object" ? game.combat as DocumentData : {};
    tx.update(gameRef, {
      status: "ended",
      endedAt: FieldValue.serverTimestamp(),
      endedPhase,
      endedLocation,
      clockRunning: false,
      clockStartedAt: null,
      clockElapsedMs: elapsed,
      combat: {
        ...combat,
        active: false,
        timerPhase: "idle",
        timerEndsAt: null,
        pausedRemainingMs: null,
      },
      historySavedAt: FieldValue.serverTimestamp(),
      inviteRoster: [],
      invitedUids: [],
    });
  });
  return { ok: true };
});

/** Reclaim the original seats and restart the clock in one transaction.
 * Attendees who left earlier stay in history only. The latest battle stays
 * paused until the DM chooses to continue it or begin a new encounter. */
export const resumeStandaloneGameSession = onCall(CALLABLE_OPTIONS, async request => {
  const uid = requireUid(request);
  const id = request.data?.gameId;
  if (!recordId(id)) throw new HttpsError("invalid-argument", "Choose a saved session.");
  const db = getFirestore();
  const ref = db.collection("games").doc(id);
  await db.runTransaction(async tx => {
    const game = (await tx.get(ref)).data();
    if (!game || game.dmUid !== uid || game.campaignId != null) {
      throw new HttpsError("permission-denied", "Only the DM can resume this session.");
    }
    if (game.status !== "ended") throw new HttpsError("failed-precondition", "This session is already open.");
    const roster = readRoster(game.participantRoster);
    const ids = [uid, ...roster.map(p => p.uid)];
    const expected = new Set(cleanStringList(game.participantUids));
    if (new Set(ids).size !== ids.length || expected.size !== roster.length ||
        roster.some(p => !recordId(p.uid) || !recordId(p.characterId) || !expected.has(p.uid))) {
      throw new HttpsError("failed-precondition", "The saved party is incomplete. Start a new session instead.");
    }
    checkRoom(roster.length);
    const refs = seatRefs(db, ids);
    const seats = await Promise.all(refs.map(seat => tx.get(seat)));
    if (seats.some(seat => seat.exists)) {
      throw new HttpsError("failed-precondition", "Someone at this table is in another session. Finish it before resuming.");
    }
    const cards = await Promise.all(roster.map(p => tx.get(db.collection("characters").doc(p.characterId))));
    if (cards.some((card, i) => card.data()?.ownerUid !== roster[i].uid)) {
      throw new HttpsError("failed-precondition", "A Hunter is no longer available. Start a new session instead.");
    }
    refs.forEach((seat, i) => tx.create(seat, {
      uid: seat.id, role: i === 0 ? "dm" : "player", gameId: id, reservedAt: FieldValue.serverTimestamp(),
    }));
    tx.update(ref, {
      status: "active", clockRunning: true, clockStartedAt: FieldValue.serverTimestamp(),
      endedAt: null, endedLocation: null, endedPhase: null, seatUids: ids,
      invitedUids: [], inviteRoster: [],
    });
  });
  return { ok: true };
});

export const discardStandaloneGameSession = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireUid(request);
  const gameId = cleanString(request.data?.gameId, 120);
  if (!gameId) throw new HttpsError("invalid-argument", "gameId is required.");

  const db = getFirestore();
  const gameRef = db.doc(`games/${gameId}`);
  await db.runTransaction(async (tx) => {
    const gameSnapshot = await tx.get(gameRef);
    if (!gameSnapshot.exists) return;
    const game = gameSnapshot.data()!;
    if (game.campaignId != null) throw new HttpsError("failed-precondition", "This is not a standalone session.");
    if (game.dmUid !== uid) throw new HttpsError("permission-denied", "Only the session creator can discard it.");
    if (game.status !== "lobby" || game.startedAt) {
      throw new HttpsError("failed-precondition", "A started session must be ended and kept in history.");
    }
    const refs = seatRefs(db, activeSeatUids(game));
    await releaseSeats(tx, refs, gameId);
    tx.delete(gameRef);
  });
  try {
    await db.recursiveDelete(gameRef);
  } catch (error) {
    logger.warn("Session parent was discarded but child cleanup failed", { gameId, error: String(error) });
  }
  return { ok: true };
});

/** The battle screen is linked to the Hunter sheet: when the DM changes a
 * Hunter's HP in battle, the Hunter's own sheet follows. Only the game's DM,
 * only for a Hunter who is a combatant in that game, and only `currentHp`
 * (plus the legacy `sheet.hpCur` mirror) — nothing else on the card. */
export const setGameHunterHp = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireUid(request);
  const gameId = cleanString(request.data?.gameId, 120);
  const characterId = cleanString(request.data?.characterId, 120);
  const raw = Number(request.data?.currentHp);
  if (!gameId || !characterId || !Number.isFinite(raw)) {
    throw new HttpsError("invalid-argument", "gameId, characterId and currentHp are required.");
  }
  const currentHp = Math.max(0, Math.min(9999, Math.round(raw)));
  // Not Tonight! [page 45]: when damage would drop the Hunter to 0, the feature
  // is expended and they remain at 1 HP.
  const spendNotTonight = request.data?.spendNotTonight === true;
  const db = getFirestore();
  const gameRef = db.doc(`games/${gameId}`);
  const characterRef = db.doc(`characters/${characterId}`);
  const combatantQuery = gameRef.collection("combatants").where("characterId", "==", characterId).limit(1);
  await db.runTransaction(async (tx) => {
    const [gameSnapshot, characterSnapshot, combatants] = await Promise.all([
      tx.get(gameRef),
      tx.get(characterRef),
      tx.get(combatantQuery),
    ]);
    if (!gameSnapshot.exists) throw new HttpsError("not-found", "Session not found.");
    const game = gameSnapshot.data()!;
    if (game.dmUid !== uid) throw new HttpsError("permission-denied", "Only the session DM can change a Hunter's HP in battle.");
    if (game.status !== "active") throw new HttpsError("failed-precondition", "The session is not running.");
    if (combatants.empty) throw new HttpsError("permission-denied", "That Hunter is not in this battle.");
    if (!characterSnapshot.exists) throw new HttpsError("not-found", "Hunter not found.");
    const sheet = characterSnapshot.data()?.sheet;
    tx.update(characterRef, {
      currentHp,
      ...(sheet && typeof sheet === "object" && "hpCur" in sheet ? { "sheet.hpCur": String(currentHp) } : {}),
      ...(spendNotTonight ? { notTonight: false } : {}),
    });
  });
  return { ok: true, currentHp };
});

/** Standalone sessions prohibit direct shop writes. The host can change
 * stock while the session is active, without gaining any other write access. */
export const setSessionShop = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireUid(request);
  const gameId = request.data?.gameId;
  if (!recordId(gameId)) throw new HttpsError("invalid-argument", "Choose a session.");
  const shop = sessionShop(request.data?.shop);
  const db = getFirestore();
  const gameRef = db.doc(`games/${gameId}`);
  await db.runTransaction(async tx => {
    const game = (await tx.get(gameRef)).data();
    if (!game || game.dmUid !== uid) throw new HttpsError("permission-denied", "Only the session DM can change the shop.");
    if (game.status !== "active") throw new HttpsError("failed-precondition", "Start the session before opening a shop.");
    tx.update(gameRef, { shop });
  });
  return { ok: true };
});

/** A player asks to buy one line from the session shop. The request waits for
 * the DM — nothing changes hands until the DM approves it. */
export const requestShopPurchase = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireUid(request);
  const gameId = cleanString(request.data?.gameId, 120);
  const lineId = cleanString(request.data?.lineId, 120);
  const characterId = cleanString(request.data?.characterId, 120);
  if (!recordId(gameId) || !recordId(lineId) || !recordId(characterId)) throw new HttpsError("invalid-argument", "gameId, lineId and characterId are required.");
  const db = getFirestore();
  const gameRef = db.doc(`games/${gameId}`);
  const characterRef = db.doc(`characters/${characterId}`);
  const requests = gameRef.collection("shopRequests");
  const requestRef = requests.doc();
  return db.runTransaction(async (tx) => {
    const [gameSnapshot, characterSnapshot] = await Promise.all([tx.get(gameRef), tx.get(characterRef)]);
    if (!gameSnapshot.exists) throw new HttpsError("not-found", "Session not found.");
    if (!characterSnapshot.exists) throw new HttpsError("not-found", "Your Hunter no longer exists.");
    const game = gameSnapshot.data()!;
    const character = characterSnapshot.data()!;
    if (game.status !== "active") throw new HttpsError("failed-precondition", "The shop is only open during an active session.");
    if (!game.shop?.open) throw new HttpsError("failed-precondition", "The shop is closed.");
    const roster = Array.isArray(game.participantRoster) ? game.participantRoster as ParticipantSnapshot[] : [];
    if (!roster.some((participant) => participant.uid === uid && participant.characterId === characterId)) {
      throw new HttpsError("permission-denied", "That Hunter is not your character in this session.");
    }
    if (character.ownerUid !== uid) throw new HttpsError("permission-denied", "You do not own that Hunter.");
    const lines = Array.isArray(game.shop.lines) ? game.shop.lines as DocumentData[] : [];
    const line = lines.find((entry) => entry.id === lineId);
    if (!line) throw new HttpsError("not-found", "That item is no longer for sale.");
    if (request.data?.offer != null && !sameOffer(line, request.data.offer)) {
      throw new HttpsError("failed-precondition", "The shop has changed. Check the item and ask again.");
    }
    const priceGp = priceInGold(line.priceGp);
    if ((Number(character.coins) || 0) < priceGp) throw new HttpsError("failed-precondition", `You need ${priceGp} GP for that.`);
    // A second tap can arrive before the pending request reaches the hunter.
    // Reuse only a request for this hunter and this exact offer.
    const pending = await tx.get(requests.where("status", "==", "pending"));
    const existing = pending.docs.find(doc => {
      const row = doc.data();
      return row.uid === uid && row.characterId === characterId && row.lineId === lineId
        && sameOffer(line, { ...row, name: row.lineName });
    });
    if (existing) return { requestId: existing.id };
    tx.create(requestRef, {
      uid,
      characterId,
      characterName: cleanString(character.name, 100) || "Hunter",
      lineId,
      lineName: cleanString(line.name, 100) || "Item",
      itemId: typeof line.itemId === "string" ? line.itemId : null,
      note: typeof line.note === "string" ? cleanString(line.note, 300) : null,
      priceGp,
      status: "pending",
      createdAt: FieldValue.serverTimestamp(),
      resolvedAt: null,
    });
    return { requestId: requestRef.id };
  });
});

/** The DM approves or declines a purchase request. Approving takes the price
 * from the Hunter's gold and puts the item in their inventory, atomically. */
export const resolveShopPurchase = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireUid(request);
  const gameId = cleanString(request.data?.gameId, 120);
  const requestId = cleanString(request.data?.requestId, 120);
  const approve = request.data?.approve === true;
  if (!recordId(gameId) || !recordId(requestId)) throw new HttpsError("invalid-argument", "gameId and requestId are required.");
  const db = getFirestore();
  const gameRef = db.doc(`games/${gameId}`);
  const requestRef = gameRef.collection("shopRequests").doc(requestId);
  await db.runTransaction(async (tx) => {
    const [gameSnapshot, requestSnapshot] = await Promise.all([tx.get(gameRef), tx.get(requestRef)]);
    if (!gameSnapshot.exists || !requestSnapshot.exists) throw new HttpsError("not-found", "That request is gone.");
    const game = gameSnapshot.data()!;
    const purchase = requestSnapshot.data()!;
    if (game.dmUid !== uid) throw new HttpsError("permission-denied", "Only the session DM can approve purchases.");
    if (purchase.status !== "pending") throw new HttpsError("failed-precondition", "That request was already answered.");
    if (!approve) {
      tx.update(requestRef, { status: "declined", resolvedAt: FieldValue.serverTimestamp() });
      return;
    }
    const roster: ParticipantSnapshot[] = Array.isArray(game.participantRoster) ? game.participantRoster : [];
    if (game.status !== "active" || !game.shop?.open ||
        !roster.some(player => player.uid === purchase.uid && player.characterId === purchase.characterId)) {
      throw new HttpsError("failed-precondition", "The shop and hunter must both be at the active table.");
    }
    const lines: DocumentData[] = Array.isArray(game.shop.lines) ? game.shop.lines : [];
    const line = lines.find(row => row.id === purchase.lineId);
    if (!line || !sameOffer(line, { ...purchase, name: purchase.lineName })) {
      throw new HttpsError("failed-precondition", "The item or price changed. Decline this request and have the hunter ask again.");
    }
    const characterRef = db.doc(`characters/${String(purchase.characterId)}`);
    const characterSnapshot = await tx.get(characterRef);
    if (!characterSnapshot.exists) throw new HttpsError("not-found", "That Hunter no longer exists.");
    const character = characterSnapshot.data()!;
    if (character.ownerUid !== purchase.uid) throw new HttpsError("failed-precondition", "This hunter changed owners.");
    const priceGp = priceInGold(purchase.priceGp);
    const coins = Number(character.coins) || 0;
    if (coins < priceGp) throw new HttpsError("failed-precondition", `${character.name ?? "The Hunter"} only has ${coins} GP.`);
    const patch: DocumentData = { coins: Math.round((coins - priceGp) * 100) / 100 };
    let itemId = purchase.itemId;
    if (!itemId) {
      // A custom shop line becomes the Hunter's own item.
      const item: DocumentData = { id: `shop-${requestId}`, name: purchase.lineName, category: "Gear", carry: "Insignificant", weightLb: 0, source: "found", unique: true };
      if (purchase.note) item.note = purchase.note;
      const customItems = Array.isArray(character.customItems) ? character.customItems as DocumentData[] : [];
      patch.customItems = [...customItems, item];
      itemId = item.id;
    }
    patch.inventory = receiveItem(character.inventory, itemId);
    tx.update(characterRef, patch);
    tx.update(requestRef, { status: "approved", resolvedAt: FieldValue.serverTimestamp() });
  });
  return { ok: true };
});

/** The session DM confirms a Hunter's death in battle (core-rulebook.txt
 * [pages 44–45]). The Hunter is archived to the fallen roster and leaves play;
 * a Favor is expended only if the Hunter holds one. Runs server side because
 * the Hunter belongs to another player. */
export const markGameHunterDead = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireUid(request);
  const gameId = cleanString(request.data?.gameId, 120);
  const characterId = cleanString(request.data?.characterId, 120);
  if (!gameId || !characterId) throw new HttpsError("invalid-argument", "gameId and characterId are required.");
  const spendFavor = request.data?.spendFavor === true;
  const db = getFirestore();
  const gameRef = db.doc(`games/${gameId}`);
  const characterRef = db.doc(`characters/${characterId}`);
  const archiveRef = db.collection("archive").doc();
  const combatantQuery = gameRef.collection("combatants").where("characterId", "==", characterId).limit(1);
  return db.runTransaction(async (tx) => {
    const [gameSnapshot, characterSnapshot, combatants] = await Promise.all([
      tx.get(gameRef),
      tx.get(characterRef),
      tx.get(combatantQuery),
    ]);
    if (!gameSnapshot.exists) throw new HttpsError("not-found", "Session not found.");
    const game = gameSnapshot.data()!;
    if (game.dmUid !== uid) throw new HttpsError("permission-denied", "Only the session DM can mark a Hunter dead.");
    if (game.status !== "active") throw new HttpsError("failed-precondition", "The session is not running.");
    if (combatants.empty) throw new HttpsError("permission-denied", "That Hunter is not in this battle.");
    if (!characterSnapshot.exists) throw new HttpsError("not-found", "Hunter not found.");
    const card: DocumentData = { ...characterSnapshot.data()!, id: characterId };
    const favors = typeof card.favors === "number" ? card.favors : 0;
    const favorSpent = spendFavor && favors > 0;
    tx.set(archiveRef, {
      originalUid: card.ownerUid ?? null,
      gameId,
      reason: "dead",
      archivedAt: FieldValue.serverTimestamp(),
      favorSpent,
      card: favorSpent ? { ...card, favors: favors - 1 } : card,
    });
    tx.delete(characterRef);
    return { ok: true, favorSpent, dropsLoot: !favorSpent, archiveId: archiveRef.id };
  });
});

/** The session DM returns a fallen Hunter to play from the fallen roster. The
 * caller may only lower Insight (to the level's cap), never change anything
 * else on the archived card. */
export const recoverGameHunter = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireUid(request);
  const archiveId = cleanString(request.data?.archiveId, 120);
  if (!archiveId) throw new HttpsError("invalid-argument", "archiveId is required.");
  const db = getFirestore();
  const archiveRef = db.doc(`archive/${archiveId}`);
  return db.runTransaction(async (tx) => {
    const archiveSnapshot = await tx.get(archiveRef);
    if (!archiveSnapshot.exists) throw new HttpsError("not-found", "That fallen Hunter is gone.");
    const entry = archiveSnapshot.data()!;
    const gameId = typeof entry.gameId === "string" ? entry.gameId : null;
    if (!gameId) throw new HttpsError("failed-precondition", "That Hunter did not fall in a session.");
    const gameSnapshot = await tx.get(db.doc(`games/${gameId}`));
    if (!gameSnapshot.exists || gameSnapshot.data()!.dmUid !== uid) {
      throw new HttpsError("permission-denied", "Only the session DM can recover a fallen Hunter.");
    }
    const card = entry.card as DocumentData | undefined;
    const characterId = typeof card?.id === "string" ? card.id : null;
    if (!card || !characterId) throw new HttpsError("failed-precondition", "The archived Hunter is incomplete.");
    const characterRef = db.doc(`characters/${characterId}`);
    if ((await tx.get(characterRef)).exists) throw new HttpsError("already-exists", "That Hunter is already back in play.");
    const archivedInsight = typeof card.insight === "number" ? card.insight : 0;
    const asked = Number(request.data?.insight);
    const insight = Number.isFinite(asked) ? Math.max(0, Math.min(archivedInsight, Math.round(asked))) : archivedInsight;
    tx.set(characterRef, { ...card, insight });
    tx.delete(archiveRef);
    return { ok: true, characterId };
  });
});
