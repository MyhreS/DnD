import { FieldValue, type Transaction } from "firebase-admin/firestore";
import { onCall } from "firebase-functions/v2/https";
import { AccessDenied, bearer, db, settings, type authorize } from "./auth";
import { tokenHash } from "./policy";

export type Owner = Awaited<ReturnType<typeof authorize>>;
const ownerAddress = "myhrefjeld@gmail.com";
const generatedId = /^[a-zA-Z0-9]{20}$/;
const deny = (): never => { throw new AccessDenied("Unavailable"); };

// The protected sign-in record pins the Google UID, independent of any app,
// campaign, support or Workshop roles. Other grants do not confer access.
export function requireOwner(identity: Owner) {
  const { token, grant } = identity;
  if (token.email?.trim().toLowerCase() !== ownerAddress || token.email_verified !== true ||
    token.firebase?.sign_in_provider !== "google.com" || !token.uid || grant.uid !== token.uid ||
    grant.enabled !== true || grant.email?.trim().toLowerCase() !== ownerAddress) deny();
}

export const book = () => db().doc("privateCampaignBooks/current");
export const policy = () => db().doc("privateCampaignSetup/current");
const library = (uid: string) => db().collection("users").doc(uid).collection("worlds");

/** Re-check the binding inside every publication transaction so a changed
 * account, grant or destination can never publish an in-flight copy. */
export async function checkOwner(tx: Transaction, identity: Owner) {
  requireOwner(identity);
  const grant = await tx.get(db().collection("privateWorkspaceGrants").doc(identity.token.uid));
  if (grant.get("sessionVersion") !== identity.grant.sessionVersion || grant.get("enabled") !== true
    || grant.get("uid") !== identity.token.uid || grant.get("email") !== identity.grant.email
    || grant.get("role") !== identity.grant.role) deny();
}

export async function campaign(identity: Owner, provision = false) {
  requireOwner(identity);
  const uid = identity.token.uid;
  return db().runTransaction(async tx => {
    await checkOwner(tx, identity);
    const [setup, binding] = await Promise.all([tx.get(policy()), tx.get(book())]);
    const title = setup.get("title");
    // This is the new, player-visible campaign name, never an old private label.
    if (setup.get("enabled") !== true || typeof title !== "string" || !title.trim() ||
      title.trim() !== title || title.length > 80 || /[\r\n]/.test(title)) deny();
    if (binding.exists) {
      const id = binding.get("worldId");
      if (binding.get("uid") !== uid || typeof id !== "string" || !generatedId.test(id)) deny();
      const world = await tx.get(library(uid).doc(id));
      if (!world.exists || world.get("name") !== title) deny();
      return { id: id as string, title: title as string, ready: binding.get("ready") === true };
    }
    if (!provision) return deny();
    // Use an existing world when unambiguous. The transaction prevents
    // duplicate worlds when the DM opens the library on two devices.
    const existing = await tx.get(library(uid).where("name", "==", title).limit(2));
    if (existing.size > 1) return deny();
    const world = existing.docs[0]?.ref ?? library(uid).doc();
    if (!generatedId.test(world.id)) return deny();
    if (existing.empty) tx.create(world, { name: title, createdAt: FieldValue.serverTimestamp() });
    tx.create(book(), { uid, worldId: world.id, ready: false });
    return { id: world.id, title: title as string, ready: false };
  });
}

export const edition = (uid: string, worldId: string, release: string) =>
  book().collection("editions").doc(tokenHash(JSON.stringify([uid, worldId, release])));

/** There is no source, target, user or role parameter. This endpoint returns
 * only a campaign ID and launch action, never any material or credentials. */
export const getCampaignCompanion = onCall({ region: "europe-west1" }, async request => {
  request.rawRequest.res?.set("Cache-Control", "private, no-store, max-age=0");
  const absent = { available: false as const };
  if (!request.auth || request.auth.token.email?.trim().toLowerCase() !== ownerAddress ||
    request.auth.token.email_verified !== true || request.auth.token.firebase?.sign_in_provider !== "google.com" ||
    request.data != null) return absent;
  try {
    const owner = await bearer(request.rawRequest.get("Authorization"));
    requireOwner(owner);
    if (owner.token.uid !== request.auth.uid) return absent;
    const config = await settings();
    const target = await campaign(owner, true);
    return { available: true as const, worldId: target.id, url: config.origin + "/#campaign", ready: target.ready };
  } catch { return absent; }
});
