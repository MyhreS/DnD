import { FieldValue, getFirestore, type DocumentData, type DocumentReference, type Transaction } from "firebase-admin/firestore";
import { HttpsError, onCall, type CallableRequest } from "firebase-functions/v2/https";
import { type ParticipantSnapshot, cleanString, recordId } from "./sessionRoster";
import { priceInGold, sameOffer } from "./sessionShop";
import {
  MAX_REQUEST_LINES, TradeError, agreedPrice, cents, lineTotal, offerOf, ownedCount, quantity,
  receiveItem, removeSold, requestLines, sameLines, type TradeLine,
} from "./shopTrade";

// Shop requests at /games/{gameId}/shopRequests/{id}. A player asks to buy a
// basket of wares, or to sell items they carry, optionally naming their own
// price. The DM approves (all or some lines), declines, or counters; the
// player accepts a counter or withdraws. Gold and items move only here.

const CALLABLE_OPTIONS = { region: "europe-west1", maxInstances: 5 } as const;
const OPEN = new Set(["pending", "countered"]);

function requireUid(request: CallableRequest): string {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in first.");
  return uid;
}

function rule<T>(run: () => T): T {
  try {
    return run();
  } catch (error) {
    if (error instanceof TradeError) throw new HttpsError("failed-precondition", error.message);
    throw error;
  }
}

function ids(data: DocumentData | undefined) {
  const gameId = cleanString(data?.gameId, 120);
  const requestId = cleanString(data?.requestId, 120);
  if (!recordId(gameId) || !recordId(requestId)) throw new HttpsError("invalid-argument", "gameId and requestId are required.");
  return { gameId, requestId };
}

/** An offered or countered price; `null` when none was named. */
function price(value: unknown): number | null {
  if (value == null || value === "") return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 100_000) {
    throw new HttpsError("invalid-argument", "Name a price between 0 and 100,000 GP.");
  }
  return cents(value);
}

const atTable = (game: DocumentData, uid: string, characterId: string) =>
  (Array.isArray(game.participantRoster) ? game.participantRoster as ParticipantSnapshot[] : [])
    .some(player => player.uid === uid && player.characterId === characterId);

function buyLines(game: DocumentData, input: unknown[]): TradeLine[] {
  const stock: DocumentData[] = Array.isArray(game.shop?.lines) ? game.shop.lines : [];
  return input.map((entry) => {
    const row = (entry ?? {}) as DocumentData;
    const line = stock.find(ware => ware.id === row.lineId);
    if (!line) throw new HttpsError("not-found", "An item in your basket is no longer for sale.");
    if (row.offer != null && !sameOffer(line, row.offer)) throw new HttpsError("failed-precondition", "The shop has changed. Check your basket and ask again.");
    return {
      lineId: String(line.id), lineName: cleanString(line.name, 100) || "Item",
      itemId: typeof line.itemId === "string" ? line.itemId : null,
      ...(typeof line.note === "string" ? { note: cleanString(line.note, 300) } : {}),
      priceGp: priceInGold(line.priceGp), qty: rule(() => quantity(row.qty ?? 1)),
    };
  });
}

function sellLines(character: DocumentData, input: unknown[]): TradeLine[] {
  return input.map((entry) => {
    const row = (entry ?? {}) as DocumentData;
    const itemId = cleanString(row.itemId, 120);
    if (!recordId(itemId)) throw new HttpsError("invalid-argument", "Choose items to sell.");
    const purity = itemId === "blood-vial" && typeof row.purity === "string" ? cleanString(row.purity, 20) : undefined;
    const qty = rule(() => quantity(row.qty ?? 1));
    const name = cleanString(row.name, 100) || "Item";
    if (ownedCount(character, itemId, purity) < qty) throw new HttpsError("failed-precondition", `You do not have ${qty} × ${name}.`);
    return { lineId: purity ? `${itemId}~${purity}` : itemId, lineName: name, itemId, ...(purity ? { purity } : {}), priceGp: price(row.priceGp) ?? 0, qty };
  });
}

/** A player asks to buy a basket (kind "buy") or to sell items (kind "sell"). */
export const requestShopPurchase = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireUid(request);
  const data = request.data ?? {};
  const gameId = cleanString(data.gameId, 120);
  const characterId = cleanString(data.characterId, 120);
  if (!recordId(gameId) || !recordId(characterId)) throw new HttpsError("invalid-argument", "gameId and characterId are required.");
  const kind = data.kind === "sell" ? "sell" : "buy";
  // Clients before baskets sent one line as { lineId, offer }.
  const input: unknown[] = Array.isArray(data.lines) ? data.lines : data.lineId != null ? [{ lineId: data.lineId, qty: 1, offer: data.offer }] : [];
  if (input.length === 0 || input.length > MAX_REQUEST_LINES) throw new HttpsError("invalid-argument", `Ask for 1 to ${MAX_REQUEST_LINES} items at a time.`);
  const keys = input.map(entry => { const row = (entry ?? {}) as DocumentData; return `${row.lineId ?? row.itemId}~${row.purity ?? ""}`; });
  if (new Set(keys).size !== keys.length) throw new HttpsError("invalid-argument", "List each item once and set its quantity.");
  const db = getFirestore();
  const gameRef = db.doc(`games/${gameId}`);
  const characterRef = db.doc(`characters/${characterId}`);
  const requests = gameRef.collection("shopRequests");
  const requestRef = requests.doc();
  return db.runTransaction(async (tx) => {
    const [gameSnapshot, characterSnapshot, open] = await Promise.all([
      tx.get(gameRef), tx.get(characterRef), tx.get(requests.where("uid", "==", uid))]);
    if (!gameSnapshot.exists) throw new HttpsError("not-found", "Session not found.");
    if (!characterSnapshot.exists) throw new HttpsError("not-found", "Your Hunter no longer exists.");
    const game = gameSnapshot.data()!;
    const character = characterSnapshot.data()!;
    if (game.status !== "active") throw new HttpsError("failed-precondition", "The shop is only open during an active session.");
    if (!game.shop?.open) throw new HttpsError("failed-precondition", "The shop is closed.");
    if (!atTable(game, uid, characterId)) throw new HttpsError("permission-denied", "That Hunter is not your character in this session.");
    if (character.ownerUid !== uid) throw new HttpsError("permission-denied", "You do not own that Hunter.");
    const lines = kind === "buy" ? buyLines(game, input) : sellLines(character, input);
    const listGp = lineTotal(lines);
    const named = price(data.offerGp);
    const offerGp = named === listGp ? null : named;
    if (kind === "buy" && (Number(character.coins) || 0) < (offerGp ?? listGp)) {
      throw new HttpsError("failed-precondition", `You need ${offerGp ?? listGp} GP for that.`);
    }
    // One open request per Hunter and direction. A repeat tap reuses it.
    const existing = open.docs.find(doc => {
      const row = doc.data();
      return row.characterId === characterId && (row.kind ?? "buy") === kind && OPEN.has(row.status);
    });
    if (existing) {
      const row = existing.data();
      if (row.status === "pending" && sameLines(requestLines(row), lines) && offerOf(row) === offerGp) return { requestId: existing.id };
      throw new HttpsError("failed-precondition", `You already have a ${kind === "buy" ? "purchase" : "sale"} waiting. Withdraw it to ask again.`);
    }
    tx.create(requestRef, {
      uid, characterId, characterName: cleanString(character.name, 100) || "Hunter", kind, lines, listGp, offerGp,
      counterGp: null, paidGp: null, soldLineIds: null, status: "pending",
      createdAt: FieldValue.serverTimestamp(), resolvedAt: null,
    });
    return { requestId: requestRef.id };
  });
});

/** Gold and items change hands for the agreed lines and price, atomically. */
async function settle(tx: Transaction, game: DocumentData, requestRef: DocumentReference, purchase: DocumentData, soldIds: string[] | null, priceGp: number) {
  if (game.status !== "active" || !game.shop?.open || !atTable(game, purchase.uid, purchase.characterId)) {
    throw new HttpsError("failed-precondition", "The shop and hunter must both be at the active table.");
  }
  const kind = purchase.kind === "sell" ? "sell" : "buy";
  const lines = requestLines(purchase).filter(line => !soldIds || soldIds.includes(line.lineId));
  if (kind === "buy") {
    const stock: DocumentData[] = Array.isArray(game.shop.lines) ? game.shop.lines : [];
    for (const line of lines) {
      const ware = stock.find(row => row.id === line.lineId);
      if (!ware || !sameOffer(ware, { ...line, name: line.lineName })) {
        throw new HttpsError("failed-precondition", `${line.lineName} changed in the shop. Decline this request and have the hunter ask again.`);
      }
    }
  }
  const characterRef = requestRef.firestore.doc(`characters/${String(purchase.characterId)}`);
  const characterSnapshot = await tx.get(characterRef);
  if (!characterSnapshot.exists) throw new HttpsError("not-found", "That Hunter no longer exists.");
  const character = characterSnapshot.data()!;
  if (character.ownerUid !== purchase.uid) throw new HttpsError("failed-precondition", "This hunter changed owners.");
  const coins = Number(character.coins) || 0;
  let patch: DocumentData;
  if (kind === "sell") {
    patch = { ...rule(() => removeSold(character, lines)), coins: cents(coins + priceGp) };
  } else {
    if (coins < priceGp) throw new HttpsError("failed-precondition", `${character.name ?? "The Hunter"} only has ${coins} GP.`);
    patch = { coins: cents(coins - priceGp) };
    let inventory: unknown = character.inventory;
    const customItems = Array.isArray(character.customItems) ? [...character.customItems as DocumentData[]] : [];
    const legacy = !Array.isArray(purchase.lines);
    for (const line of lines) {
      let itemId = line.itemId;
      if (!itemId) {
        // A custom shop line becomes the Hunter's own item.
        itemId = legacy ? `shop-${requestRef.id}` : `shop-${requestRef.id}-${line.lineId}`;
        customItems.push({ id: itemId, name: line.lineName, category: "Gear", carry: "Insignificant", weightLb: 0, source: "found", unique: true, ...(line.note ? { note: line.note } : {}) });
        patch.customItems = customItems;
      }
      inventory = receiveItem(inventory, itemId, line.qty);
    }
    patch.inventory = inventory;
  }
  tx.update(characterRef, patch);
  tx.update(requestRef, { status: "approved", paidGp: priceGp, soldLineIds: soldIds, resolvedAt: FieldValue.serverTimestamp() });
}

/** The DM approves (all or some lines), declines, or counters a request. */
export const resolveShopPurchase = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireUid(request);
  const { gameId, requestId } = ids(request.data);
  const action = request.data?.action ?? (request.data?.approve === true ? "approve" : "decline");
  if (!["approve", "decline", "counter"].includes(action)) throw new HttpsError("invalid-argument", "Approve, decline or counter.");
  const counterGp = action === "counter" ? price(request.data?.counterGp) : null;
  if (action === "counter" && counterGp == null) throw new HttpsError("invalid-argument", "Name your counter price.");
  const db = getFirestore();
  const gameRef = db.doc(`games/${gameId}`);
  const requestRef = gameRef.collection("shopRequests").doc(requestId);
  await db.runTransaction(async (tx) => {
    const [gameSnapshot, requestSnapshot] = await Promise.all([tx.get(gameRef), tx.get(requestRef)]);
    if (!gameSnapshot.exists || !requestSnapshot.exists) throw new HttpsError("not-found", "That request is gone.");
    const game = gameSnapshot.data()!;
    const purchase = requestSnapshot.data()!;
    if (game.dmUid !== uid) throw new HttpsError("permission-denied", "Only the session DM can answer shop requests.");
    if (!OPEN.has(purchase.status)) throw new HttpsError("failed-precondition", "That request was already answered.");
    if (action === "decline") {
      tx.update(requestRef, { status: "declined", resolvedAt: FieldValue.serverTimestamp() });
      return;
    }
    if (action === "counter") {
      tx.update(requestRef, { status: "countered", counterGp });
      return;
    }
    if (purchase.status !== "pending") throw new HttpsError("failed-precondition", "You countered this request. Wait for the hunter, or decline it.");
    const lines = requestLines(purchase);
    const picked = Array.isArray(request.data?.lineIds) ? lines.map(line => line.lineId).filter(id => request.data.lineIds.includes(id)) : null;
    if (picked && picked.length === 0) throw new HttpsError("invalid-argument", "Pick at least one item to approve.");
    const soldIds = picked && picked.length < lines.length ? picked : null;
    await settle(tx, game, requestRef, purchase, soldIds, agreedPrice(lines, soldIds, offerOf(purchase)));
  });
  return { ok: true };
});

/** The player accepts the DM's counter, or withdraws their request. */
export const answerShopRequest = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireUid(request);
  const { gameId, requestId } = ids(request.data);
  const accept = request.data?.action === "accept";
  if (!accept && request.data?.action !== "withdraw") throw new HttpsError("invalid-argument", "Accept or withdraw.");
  const db = getFirestore();
  const gameRef = db.doc(`games/${gameId}`);
  const requestRef = gameRef.collection("shopRequests").doc(requestId);
  await db.runTransaction(async (tx) => {
    const [gameSnapshot, requestSnapshot] = await Promise.all([tx.get(gameRef), tx.get(requestRef)]);
    if (!gameSnapshot.exists || !requestSnapshot.exists) throw new HttpsError("not-found", "That request is gone.");
    const purchase = requestSnapshot.data()!;
    if (purchase.uid !== uid) throw new HttpsError("permission-denied", "That is not your request.");
    if (!OPEN.has(purchase.status)) throw new HttpsError("failed-precondition", "That request was already answered.");
    if (!accept) {
      tx.update(requestRef, { status: "withdrawn", resolvedAt: FieldValue.serverTimestamp() });
      return;
    }
    if (purchase.status !== "countered" || typeof purchase.counterGp !== "number") {
      throw new HttpsError("failed-precondition", "There is no counter offer to accept.");
    }
    await settle(tx, gameSnapshot.data()!, requestRef, purchase, null, purchase.counterGp);
  });
  return { ok: true };
});

