import type { DocumentData } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";

export interface ParticipantSnapshot {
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

export function cleanString(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function cleanStringList(value: unknown, max = 41): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is string => typeof item === "string" && item.length > 0))].slice(0, max);
}

export function recordId(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(value);
}

export function checkRoom(size: number) {
  if (size > 40) throw new HttpsError("failed-precondition", "Keep the table to 40 Hunters, including invitations.");
}

export function participantFrom(id: string, data: DocumentData): ParticipantSnapshot {
  const now = Date.now();
  const sheet = data.sheet && typeof data.sheet === "object" ? data.sheet as DocumentData : {};
  return {
    uid: String(data.ownerUid ?? ""),
    characterId: id,
    playerName: cleanString(data.ownerName || "Player", 100),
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

export function activeSeatUids(game: DocumentData): string[] {
  const recorded = cleanStringList(game.seatUids);
  if (recorded.length > 0) return recorded;
  return cleanStringList([game.dmUid, ...(Array.isArray(game.participantUids) ? game.participantUids : [])]);
}

export function attendeeRoster(game: DocumentData, current: ParticipantSnapshot[]): ParticipantSnapshot[] {
  const saved = Array.isArray(game.attendeeRoster) ? game.attendeeRoster as ParticipantSnapshot[] : current;
  const byUid = new Map(saved.map((participant) => [participant.uid, participant]));
  current.forEach((participant) => byUid.set(participant.uid, participant));
  return [...byUid.values()];
}

export function readRoster(value: unknown): ParticipantSnapshot[] {
  return Array.isArray(value) ? value as ParticipantSnapshot[] : [];
}

export function withoutUid(value: unknown, uid: string): ParticipantSnapshot[] {
  return readRoster(value).filter((participant) => participant.uid !== uid);
}
