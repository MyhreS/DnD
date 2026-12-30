import { checkedPair, pairStatus } from "./delvePair";
import { randomInt } from "node:crypto";
import { FieldValue, getFirestore, type DocumentData, type Transaction } from "firebase-admin/firestore";
import { HttpsError, onCall, type CallableRequest } from "firebase-functions/v2/https";
import {
  activeSeatUids, attendeeRoster, checkRoom, cleanString, cleanStringList, participantFrom,
  readRoster, recordId, withoutUid, type ParticipantSnapshot,
} from "./sessionRoster";

const options = { region: "europe-west1", maxInstances: 5 } as const;
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const worldPattern = /^[A-Za-z0-9]{20}$/;

function verified(request: CallableRequest) {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in to play.");
  if (request.auth.token.email_verified !== true || !recordId(request.auth.uid)) {
    throw new HttpsError("permission-denied", "Sign in with a verified account to play.");
  }
  return request.auth.uid;
}

// World IDs are scoped to their owner. None of the IDs can contain a period.
function tableKey(dm: string, world: string) {
  return world + "." + dm;
}

export function setTableSession(
  tx: Transaction, dm: string, world: string, gameId: string | null, status: "lobby" | "active" | null, title = "",
) {
  tx.set(getFirestore().collection("campaignTables").doc(tableKey(dm, world)), { gameId, status, title });
}

function membership(dmUid: string, worldId: string, name: string, player: ParticipantSnapshot) {
  const { uid, characterId, playerName, joinedAt } = player;
  return { uid, characterId, playerName, joinedAt, hunterName: player.name, dmUid, worldId, name };
}

// Only an unused campaign can be discarded here. A world document is
// never a substitute for checking the separate roster, history and subcollections.
export const deleteEmptyCampaign = onCall(options, async request => {
  const uid = verified(request);
  const { worldId, name } = request.data ?? {};
  if (typeof worldId !== "string" || !worldPattern.test(worldId) || typeof name !== "string" || !name.trim()) {
    throw new HttpsError("invalid-argument", "Confirm the campaign name.");
  }
  const db = getFirestore();
  const ref = db.doc('users/' + uid + '/worlds/' + worldId);
  const table = db.collection("campaignTables").doc(tableKey(uid, worldId));
  await db.runTransaction(async tx => {
    const world = await tx.get(ref);
    if (!world.exists || world.get("name") !== name) throw new HttpsError("not-found", "Check the campaign name.");
    const used = () => new HttpsError("failed-precondition", "Only empty campaigns without members or session history can be deleted.");
    if (Object.keys(world.data()!).some(k => !["name", "joinCode", "createdAt"].includes(k))) throw used();
    const seat = await tx.get(table);
    if (seat.get("gameId") || seat.get("status")) throw used();
    for (const collection of ["campaignMembers", "games"]) {
      const rows = await tx.get(db.collection(collection).where("worldId", "==", worldId));
      if (rows.docs.some(row => row.get("dmUid") === uid)) throw used();
    }
    const groups = new Set(["delves", "sessionPrep", "entries", "enemies", "encounters", "media"]);
    for (const child of await ref.listCollections()) groups.add(child.id);
    for (const group of groups) {
      if (!(await tx.get(ref.collection(group).limit(1))).empty) throw used();
    }
    const code = world.get("joinCode");
    if (code) {
      if (!recordId(code)) throw used();
      const invite = await tx.get(db.collection("campaignCodes").doc(code));
      if (invite.get("dmUid") !== uid || invite.get("worldId") !== worldId) throw used();
      tx.delete(invite.ref);
    }
    if (seat.exists) tx.delete(table);
    tx.delete(ref);
  });
  return { ok: true };
});

async function reserveCode(tx: Transaction) {
  const codes = getFirestore().collection("campaignCodes");
  for (let attempt = 0; attempt < 10; attempt++) {
    const ref = codes.doc(Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join(""));
    if (!(await tx.get(ref)).exists) return ref;
  }
  throw new HttpsError("unavailable", "Couldn’t reserve a code. Please try again.");
}

/** The owner can create a world and code atomically, or open a pre-code world.
 * A returning player can trigger the same upgrade from a verified previous
 * seat. A pending invitation is never proof of membership. */
export const prepareCampaign = onCall(options, async request => {
  const uid = verified(request);
  const db = getFirestore();
  const previous = request.data?.previousGameId;
  return db.runTransaction(async tx => {
    let dmUid = uid;
    let worldId = request.data?.worldId;
    if (previous != null) {
      if (!recordId(previous)) throw new HttpsError("invalid-argument", "Choose a campaign.");
      const game = (await tx.get(db.collection("games").doc(previous))).data();
      if (!game || !recordId(game.dmUid) || game.campaignId !== null || !cleanStringList(game.participantUids).includes(uid)
        || !readRoster(game.participantRoster).some(p => p.uid === uid)) {
        throw new HttpsError("permission-denied", "Join with the campaign code.");
      }
      dmUid = game.dmUid;
      worldId = game.worldId;
    }
    if (typeof worldId !== "string" || !worldPattern.test(worldId)) {
      throw new HttpsError("invalid-argument", "Choose a saved campaign.");
    }
    const ref = db.doc(`users/${dmUid}/worlds/${worldId}`);
    const world = await tx.get(ref);
    const tableId = tableKey(dmUid, worldId);
    if (world.get("joinCode")) return { tableId };
    const name = world.exists ? world.get("name") : previous == null && request.data?.name;
    if (typeof name !== "string" || !name.trim() || name.length > 80) {
      throw new HttpsError("not-found", "Choose a saved campaign.");
    }
    const code = await reserveCode(tx);
    const players = new Map<string, ParticipantSnapshot>();
    const table = await tx.get(db.collection("campaignTables").doc(tableId));
    let open: { id: string; game: DocumentData } | undefined;
    if (world.exists) {
      const history = await tx.get(db.collection("games").where("worldId", "==", worldId));
      for (const row of history.docs) {
        const game = row.data();
        if (game.dmUid !== dmUid || game.campaignId !== null) continue;
        if (game.status === "lobby" || game.status === "active") open = { id: row.id, game };
        const seated = cleanStringList(game.participantUids);
        for (const p of readRoster(game.participantRoster)) {
          if (!recordId(p.uid) || !recordId(p.characterId) || !seated.includes(p.uid) || p.uid === dmUid) continue;
          if (!players.has(p.uid) || players.get(p.uid)!.joinedAt < p.joinedAt) players.set(p.uid, p);
        }
      }
    }
    if (world.exists) tx.update(ref, { joinCode: code.id });
    else tx.create(ref, { name: name.trim(), createdAt: FieldValue.serverTimestamp(), joinCode: code.id });
    tx.create(code, { dmUid, worldId });
    if (!table.exists) setTableSession(tx, dmUid, worldId, open?.id ?? null, open?.game.status ?? null, open?.game.title);
    for (const p of players.values()) {
      tx.create(db.collection("campaignMembers").doc(tableId + "." + p.uid), membership(dmUid, worldId, name, p));
    }
    return { tableId };
  });
});

// Commit the limit separately so invalid codes count even when lookup fails.
async function countAttempt(uid: string) {
  const db = getFirestore();
  const ref = db.collection("campaignAttempts").doc(uid);
  await db.runTransaction(async tx => {
    const last = (await tx.get(ref)).data();
    const now = Date.now();
    const sameWindow = last && now - last.start < 60_000;
    if (sameWindow && last.count >= 10) {
      throw new HttpsError("resource-exhausted", "Too many attempts. Wait a minute before trying again.");
    }
    tx.set(ref, sameWindow ? { start: last.start, count: last.count + 1 } : { start: now, count: 1 });
  });
}

export const joinCampaign = onCall(options, async request => {
  const uid = verified(request);
  const code = cleanString(request.data?.code, 64).replace(/[-\s]/g, "").toUpperCase();
  const id = request.data?.characterId;
  if (!/^[A-Z0-9]{6}$/.test(code) || !recordId(id)) {
    throw new HttpsError("invalid-argument", "Choose your Hunter and enter all six letters or numbers.");
  }
  await countAttempt(uid);
  const db = getFirestore();
  return db.runTransaction(async tx => {
    const card = (await tx.get(db.collection("characters").doc(id))).data();
    if (!card || card.ownerUid !== uid) throw new HttpsError("permission-denied", "Choose one of your own Hunters.");
    const lookup = (await tx.get(db.collection("campaignCodes").doc(code))).data();
    const unknown = new HttpsError("not-found", "No campaign has that code. Check it with your DM.");
    if (!lookup) throw unknown;
    const { dmUid, worldId } = lookup;
    if (uid === dmUid) throw new HttpsError("failed-precondition", "You’re the DM of this campaign. Play a Hunter with a different account.");
    const world = await tx.get(db.doc(`users/${dmUid}/worlds/${worldId}`));
    if (world.get("joinCode") !== code) throw unknown;
    const tableId = tableKey(dmUid, worldId);
    const ref = db.collection("campaignMembers").doc(tableId + "." + uid);
    const saved = await tx.get(ref);
    // A retry, or opening another browser, must never replace the joined Hunter.
    if (!saved.exists) tx.create(ref, membership(dmUid, worldId, world.get("name"), participantFrom(id, card)));
    return { tableId };
  });
});

export const startCampaignSession = onCall(options, async request => {
  const uid = verified(request);
  const id = request.data?.gameId;
  if (!recordId(id)) throw new HttpsError("invalid-argument", "Choose a session.");
  const db = getFirestore();
  await db.runTransaction(async tx => {
    const ref = db.collection("games").doc(id);
    const game = (await tx.get(ref)).data();
    if (!game || game.dmUid !== uid || !game.worldId || game.campaignId !== null) {
      throw new HttpsError("permission-denied", "Only the campaign DM can start this session.");
    }
    if (game.status !== "lobby") throw new HttpsError("failed-precondition", "This session is no longer waiting.");
    tx.update(ref, { status: "active", startedAt: FieldValue.serverTimestamp(), clockRunning: true, clockStartedAt: Date.now() });
    setTableSession(tx, uid, game.worldId, id, "active", game.title);
  });
  return { ok: true };
});


/** Opening the campaign seats the player in its live session. Seats are per
 * session: a player may sit at several tables at once (even with the same
 * Hunter) and a DM may play at other tables while running their own. Late
 * arrivals can see a running battle without altering its initiative order,
 * and can participate in the next encounter. */
export const enterCampaign = onCall(options, async request => {
  const uid = verified(request);
  const { tableId, gameId, characterId } = request.data ?? {};
  if (typeof tableId !== "string" || !/^[A-Za-z0-9]{20}\.[A-Za-z0-9_-]{1,128}$/.test(tableId)
    || (gameId !== null && !recordId(gameId)) || (characterId != null && !recordId(characterId))) {
    throw new HttpsError("invalid-argument", "Choose a campaign.");
  }
  const db = getFirestore();
  return db.runTransaction(async tx => {
    const memberRef = db.collection("campaignMembers").doc(tableId + "." + uid);
    const member = (await tx.get(memberRef)).data();
    if (!member || member.uid !== uid || member.dmUid === uid) {
      throw new HttpsError("permission-denied", "Join with the campaign code first.");
    }
    const table = (await tx.get(db.collection("campaignTables").doc(tableId))).data();
    if (!table || table.gameId !== gameId) throw new HttpsError("aborted", "The session changed. Open the campaign again.");
    const ref = gameId ? db.collection("games").doc(gameId) : null;
    const game = ref ? (await tx.get(ref)).data() : null;
    if (gameId && (!game || game.dmUid !== member.dmUid || game.worldId !== member.worldId
      || game.campaignId !== null || game.status === "ended")) {
      throw new HttpsError("failed-precondition", "That session has finished.");
    }
    const current = readRoster(game?.participantRoster).find(p => p.uid === uid);
    const id = characterId ?? current?.characterId ?? member.characterId;
    if (!id) throw new HttpsError("failed-precondition", "Choose a Hunter to bring into this campaign.");
    // A waiting lobby may swap to the Hunter the player chose; a live session keeps its Hunter.
    const swap = !!current && current.characterId !== id;
    if (swap && (!characterId || game?.status !== "lobby")) {
      throw new HttpsError("failed-precondition", "Keep the same Hunter until this session ends.");
    }
    if (current && !swap && member.characterId === id) return { ok: true };
    const card = (await tx.get(db.collection("characters").doc(id))).data();
    if (characterId && card?.ownerUid !== uid) throw new HttpsError("permission-denied", "Choose one of your own Hunters.");
    if (!card || card.ownerUid !== uid) {
      throw new HttpsError("failed-precondition", "This Hunter is unavailable. Choose another Hunter for this campaign.");
    }
    const participant = participantFrom(id, card);
    if (ref && game && !current) {
      const roster = [...withoutUid(game.participantRoster, uid), participant];
      checkRoom(roster.length);
      tx.update(ref, {
        participantRoster: roster, participantUids: roster.map(p => p.uid),
        seatUids: cleanStringList([...activeSeatUids(game), uid]),
        attendeeRoster: attendeeRoster(game, roster),
        invitedUids: cleanStringList(game.invitedUids).filter(id => id !== uid),
        inviteRoster: withoutUid(game.inviteRoster, uid),
      });
    } else if (ref && game && swap) {
      const roster = [...withoutUid(game.participantRoster, uid), participant];
      tx.update(ref, {
        participantRoster: roster, participantUids: roster.map(p => p.uid),
        attendeeRoster: attendeeRoster(game, roster),
      });
    }
    tx.update(memberRef, { characterId: id, hunterName: participant.name, playerName: participant.playerName });
    return { ok: true };
  });
});

/** Takes a player, or just their Hunter, out of a campaign. A player may
 * leave (`remove`) at any time, also mid-session: they stop being a member
 * and their seat at the live session is freed. The campaign's DM may unbind
 * any player's Hunter or remove the player entirely, also from a live
 * session between battles. A player holds one Hunter per campaign, so the
 * DM's party Remove always removes the player with it. */
export const removeFromCampaign = onCall(options, async request => {
  const uid = verified(request);
  const { tableId, playerUid, remove } = request.data ?? {};
  if (typeof tableId !== "string" || !/^[A-Za-z0-9]{20}\.[A-Za-z0-9_-]{1,128}$/.test(tableId)
    || (playerUid != null && !recordId(playerUid)) || (remove != null && typeof remove !== "boolean")) {
    throw new HttpsError("invalid-argument", "Choose a campaign.");
  }
  const target = playerUid ?? uid;
  const dm = tableId.slice(tableId.indexOf(".") + 1) === uid;
  if (target !== uid && !dm) throw new HttpsError("permission-denied", "Only the campaign DM can do that.");
  const db = getFirestore();
  await db.runTransaction(async tx => {
    const memberRef = db.collection("campaignMembers").doc(tableId + "." + target);
    const member = (await tx.get(memberRef)).data();
    if (!member || member.uid !== target || member.dmUid === target || tableKey(member.dmUid, member.worldId) !== tableId) {
      throw new HttpsError("not-found", "That player hasn’t joined this campaign.");
    }
    const table = (await tx.get(db.collection("campaignTables").doc(tableId))).data();
    const ref = table?.gameId ? db.collection("games").doc(table.gameId) : null;
    const game = ref ? (await tx.get(ref)).data() : null;
    const seated = !!game && game.status !== "ended" && readRoster(game.participantRoster).some(p => p.uid === target);
    // A player may walk away mid-session, even mid-battle: like a late
    // arrival, leaving never rewrites a running initiative order, so their
    // row stays in the battle for the DM to resolve. A DM removing someone
    // else waits for the battle to end.
    if (seated && dm && target !== uid && game.status !== "lobby" && game.combat?.active) {
      throw new HttpsError("failed-precondition", "End the battle first.");
    }
    // A removed player also loses any pending request to join this session.
    const invited = remove && !!game && game.status !== "ended" && cleanStringList(game.invitedUids).includes(target);
    if (ref && game && (seated || invited)) {
      const remaining = withoutUid(game.participantRoster, target);
      tx.update(ref, {
        ...(seated ? {
          participantRoster: remaining, participantUids: remaining.map(p => p.uid),
          seatUids: activeSeatUids(game).filter(id => id !== target),
          // A lobby forgets them; a live session remembers who attended.
          ...(game.status === "lobby" ? { attendeeRoster: withoutUid(game.attendeeRoster, target) } : {}),
        } : {}),
        ...(invited ? {
          invitedUids: cleanStringList(game.invitedUids).filter(id => id !== target),
          inviteRoster: withoutUid(game.inviteRoster, target),
        } : {}),
      });
    }
    if (remove) tx.delete(memberRef);
    else tx.update(memberRef, { characterId: "", hunterName: "" });
  });
  return { ok: true };
});

// Private map state never enters a table or membership document.
export const campaignDelves = onCall(options, async request => {
  const uid = verified(request);
  const { owner, worldId, id: legacyId, payload, prior, studio, mapId, list, pair } = request.data ?? {};
  // Old servers reject null IDs. Never let a mixed deployment acknowledge a
  // save as a read, or write a Studio document using the legacy protocol.
  const modern = studio === 1 && legacyId === null;
  if (modern ? Number(list === true) + Number(mapId !== undefined) + Number(pair !== undefined) !== 1
    : studio !== undefined || legacyId === null || mapId !== undefined || pair !== undefined || list !== undefined) {
    throw new HttpsError("failed-precondition", "Update the app before opening this dungeon.");
  }
  const id = modern ? mapId : legacyId;
  if (owner !== uid || typeof worldId !== "string" || !worldPattern.test(worldId)) {
    throw new HttpsError("permission-denied", "Check the active campaign.");
  }
  const db = getFirestore();
  const world = db.doc("users/" + uid + "/worlds/" + worldId);
  const maps = world.collection("delves");
  function unpack(value: unknown) {
    if (typeof value === "string") return value;
    if (modern && value && typeof value === "object" && "studio1" in value && typeof value.studio1 === "string") return value.studio1;
    throw new HttpsError("failed-precondition", "Update the app before opening this dungeon.");
  }
  function save(tx: Transaction, ref: ReturnType<typeof maps.doc>, old: unknown, data: string, revision: number) {
    if (old !== undefined) unpack(old);
    if (modern && typeof old === "string") {
      tx.create(ref.collection("backups").doc("before-studio"), {
        payload: old, revision: revision - 1, createdAt: FieldValue.serverTimestamp(),
      });
    }
    // Legacy clients use JSON.parse directly. A structured field prevents an
    // older backend from handing them an incomplete but editable drawing.
    tx.set(ref, {payload: modern ? {studio1: data} : data, revision, updatedAt: FieldValue.serverTimestamp()});
  }
  return db.runTransaction(async tx => {
    if (!(await tx.get(world)).exists) throw new HttpsError("not-found", "Campaign unavailable.");
    // null fails closed on older servers, which reject non-string write IDs.
    if (modern && pair !== undefined) {
      const jobs = checkedPair(request.data.pair);
      const refs = jobs.map(job => maps.doc(job.id));
      const records = await tx.getAll(...refs);
      const current = records.map(row => ({ revision: row.get("revision") ?? 0, payload: row.exists ? unpack(row.get("payload")) : undefined }));
      if (pairStatus(jobs, current) === "write") {
        jobs.forEach(({payload, prior}, i) => {
          save(tx, refs[i], records[i].get("payload"), payload, prior + 1);
        });
      }
      return jobs.map(job => ({id: job.id, revision: job.prior + 1, payload: ""}));
    }
    if (id === undefined) {
      const rows = await tx.get(maps);
      return rows.docs.map(d => ({ id: d.id, payload: unpack(d.get("payload")), revision: d.get("revision") }));
    }
    if (typeof id !== "string" || !/^[a-zA-Z0-9-]{1,90}$/.test(id) || !Number.isSafeInteger(prior)
      || prior < 0 || typeof payload !== "string" || Buffer.byteLength(payload) > 800000) {
      throw new HttpsError("invalid-argument", "Invalid map size or version.");
    }
    let plan;
    try { plan = JSON.parse(payload); } catch { throw new HttpsError("invalid-argument", "Invalid map."); }
    if (!plan?.floor || !Array.isArray(plan.seen) || !Array.isArray(plan.pieces)) {
      throw new HttpsError("invalid-argument", "Missing map details.");
    }
    const ref = maps.doc(id);
    const current = await tx.get(ref);
    if ((current.get("revision") ?? 0) !== prior) throw new HttpsError("aborted", "Map changed elsewhere.");
    save(tx, ref, current.get("payload"), payload, prior + 1);
    return [];
  });
});

import {onlineDelve} from "./delveAccess";
export const delveSeat = onCall(options, request => onlineDelve(verified(request),request.data??{},getFirestore()));
