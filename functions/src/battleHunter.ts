import { getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { changeHunter, validBattleAction } from "./battleVitals";
import { readRoster, recordId } from "./sessionRoster";

// The DM can write combatants, so a character ID on a row alone is not an
// authorization. Check the server-maintained seat and its owner as well.
export const setGameHunterHp = onCall({ region: "europe-west1", maxInstances: 5 }, async request => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in first.");
  const { gameId, characterId, combatantId, encounterId, revision, action, points } = request.data ?? {};
  if (!recordId(gameId) || !recordId(characterId) || !recordId(combatantId)
    || !Number.isSafeInteger(encounterId) || !Number.isSafeInteger(revision) || !validBattleAction(action, points)) {
    throw new HttpsError("invalid-argument", "Choose a combatant, action and amount.");
  }

  const db = getFirestore();
  const gameRef = db.collection("games").doc(gameId);
  const cardRef = db.collection("characters").doc(characterId);
  const rowRef = gameRef.collection("combatants").doc(combatantId);
  const viewRef = gameRef.collection("battleView").doc(combatantId);
  await db.runTransaction(async tx => {
    const game = (await tx.get(gameRef)).data();
    if (!game || game.dmUid !== uid || !game.worldId || game.campaignId !== null) {
      throw new HttpsError("permission-denied", "Only this campaign’s DM can change battle values.");
    }
    const combat = game.combat;
    if (game.status !== "active" || combat?.active !== true || (combat.encounterId ?? 0) !== encounterId
      || (combat.revision ?? 0) !== revision || combat.turnId !== combatantId) {
      throw new HttpsError("failed-precondition", "The turn changed. Check who is acting.");
    }
    const player = readRoster(game.participantRoster).find(p => p.characterId === characterId);
    if (!player || !recordId(player.uid)) throw new HttpsError("permission-denied", "This Hunter is not in the session.");
    const [seat, sheet, privateRow, publicRow] = await Promise.all([
      tx.get(db.collection("activeGameSeats").doc(player.uid)), tx.get(cardRef), tx.get(rowRef), tx.get(viewRef),
    ]);
    const card = sheet.data();
    const row = privateRow.data();
    if (seat.get("gameId") !== gameId || seat.get("role") !== "player" || !card || card.ownerUid !== player.uid
      || !row || row.kind !== "pc" || row.characterId !== characterId || row.defeated || (row.encounterId ?? 0) !== encounterId) {
      throw new HttpsError("permission-denied", "This Hunter is no longer in the battle.");
    }
    const change = changeHunter(card, action, points, combat.round, row.bloodTingeRound);
    if (!change) throw new HttpsError("failed-precondition", "Check the Hunter’s latest values.");
    const fields = Object.fromEntries(Object.entries(change.sheet).map(([key, value]) => ["sheet." + key, value]));
    tx.update(cardRef, { ...change.card, ...fields, updatedAt: Date.now() });
    if (change.bloodTingeRound !== undefined) tx.update(rowRef, { bloodTingeRound: change.bloodTingeRound });
    if (change.overflow !== undefined && (row.currentHp ?? null) !== change.overflow) {
      tx.update(rowRef, { currentHp: change.overflow });
      if (publicRow.get("kind") === "pc" && publicRow.get("characterId") === characterId
        && (publicRow.get("encounterId") ?? 0) === encounterId) {
        tx.update(viewRef, { currentHp: change.overflow });
      }
    }
  });
  return { ok: true };
});
