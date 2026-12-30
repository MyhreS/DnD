import { randomUUID } from "node:crypto";
import type { Firestore } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { activeSeatUids, readRoster, recordId } from "./sessionRoster";

function deny(): never {
  throw new HttpsError("permission-denied", "No current dungeon share.");
}
const allowed = [
  "move",
  "rotate",
  "ping",
  "measure",
  "rite",
  "conditions",
  "inspect",
];
function square(value: unknown): number {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 0 ||
    value >= 625
  )
    deny();
  return value;
}
function names(value: unknown, max: number, length: number): string[] {
  if (!Array.isArray(value) || value.length > max) deny();
  return value.map((v) => {
    if (typeof v !== "string" || v.length > length) deny();
    return v;
  });
}
export function frame(value: unknown) {
  if (!value || typeof value !== "object") deny();
  const input = value as Record<string, unknown>;
  const grants = names(input.grants, 7, 12);
  if (grants.some((k) => !allowed.includes(k))) deny();
  if (!Array.isArray(input.cells) || input.cells.length > 625) deny();
  const cells = input.cells.map(square);
  if (!cells.includes(312)) deny();
  return {
    grants,
    cells,
    conditions: grants.includes("conditions")
      ? names(input.conditions, 32, 80)
      : [],
    note: grants.includes("inspect") ? names([input.note], 1, 1200)[0] : "",
  };
}
export function action(
  view: ReturnType<typeof frame>,
  kind: unknown,
  at: unknown,
) {
  if (kind !== "move" && kind !== "rotate" && kind !== "ping") deny();
  const cell = square(at);
  if (!view.grants.includes(kind) || !view.cells.includes(cell) || cell === 312)
    deny();
  return { kind, cell };
}

export async function onlineDelve(
  uid: string,
  data: Record<string, unknown>,
  db: Firestore,
) {
  const { gameId, op } = data;
  if (!recordId(gameId)) deny();

  return db.runTransaction(async (tx) => {
    const game = (await tx.get(db.collection("games").doc(gameId))).data();
    if (
      !game ||
      game.status !== "active" ||
      !recordId(game.worldId) ||
      !recordId(game.dmUid)
    )
      deny();
    const gm = game.dmUid === uid;
    const target = gm ? data.target : uid;
    if (!recordId(target) || target === game.dmUid) deny();
    const ref = db
      .collection("delveShares")
      .doc(gameId)
      .collection("seats")
      .doc(target);
    if (gm && op === "revoke") {
      tx.delete(ref);
      return { ok: true };
    }
    const table = game.worldId + "." + game.dmUid;
    const [session, member, doc] = await tx.getAll(
      db.collection("campaignTables").doc(table),
      db.collection("campaignMembers").doc(table + "." + target),
      ref,
    );
    const seats = readRoster(game.participantRoster).filter(
      (p) => p.uid === target,
    );
    const seat = seats[0];
    if (
      session.get("gameId") !== gameId ||
      session.get("status") !== "active" ||
      seats.length !== 1 ||
      seat.role !== "player" ||
      !activeSeatUids(game).includes(target) ||
      !recordId(seat.characterId) ||
      member.get("characterId") !== seat.characterId ||
      member.get("uid") !== target ||
      member.get("dmUid") !== game.dmUid ||
      member.get("worldId") !== game.worldId ||
      !Number.isSafeInteger(seat.joinedAt) ||
      data.characterId !== seat.characterId
    )
      deny();
    const now = Date.now();
    if (gm && op === "share") {
      const view = frame(data.view),
        version = randomUUID(),
        expires = now + 300000;
      tx.set(ref, {
        view,
        version,
        expires,
        table,
        joined: seat.joinedAt,
        characterId: seat.characterId,
        request: null,
      });
      return { version, expires };
    }
    const saved = doc.data();
    if (
      !saved ||
      saved.table !== table ||
      saved.characterId !== seat.characterId ||
      saved.joined !== seat.joinedAt ||
      !Number.isSafeInteger(saved.expires) ||
      saved.expires <= now
    )
      deny();
    const view = frame(saved.view);
    if (!gm && op === "read")
      return {
        view,
        version: saved.version,
        remaining: saved.expires - now,
        request: saved.request ?? null,
      };
    if (data.version !== saved.version) deny();
    if (!gm && op === "request" && !saved.request) {
      tx.update(ref, { request: action(view, data.kind, data.cell) });
      return { ok: true };
    }
    if (gm && op === "check") return { request: saved.request };
    if (gm && op === "finish" && saved.request) {
      tx.delete(ref);
      return { request: saved.request };
    }
    return deny();
  });
}
