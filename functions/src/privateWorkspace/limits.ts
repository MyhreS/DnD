import { createHmac } from "node:crypto";
import { db, type Settings } from "./auth";
import type { Request } from "firebase-functions/v2/https";

export function clientAddress(req: Request) {
  // Only the isolated emulator forwards calls without a transport peer.
  const demo = process.env.FUNCTIONS_EMULATOR === "true" && process.env.GCLOUD_PROJECT?.startsWith("demo-");
  return demo ? "emulator-loopback" : req.ip || req.socket.remoteAddress;
}

/** Separate from the password budget. Large editions deliberately make many
 * small requests. Bound the whole transfer by both identity and network. */
export async function bookAttempt(config: Settings, uid: string, req: Request) {
  const address = clientAddress(req);
  if (!address || address.length > 100) throw new Error("Unavailable");
  const limits = db().collection("privateCampaignBooks/current/limits");
  const bucket = (key: string) => limits.doc(createHmac("sha256", config.networkSalt).update(key).digest("hex"));
  const subject = bucket("account:" + uid);
  const network = bucket("network:" + address);
  await db().runTransaction(async tx => {
    const now = Date.now();
    const records = await tx.getAll(subject, network);
    for (const record of records) {
      const reset = !record.exists || record.get("until") < now;
      const count = reset ? 0 : record.get("count");
      if (!Number.isSafeInteger(count) || count < 0 || count >= 1200) throw new Error("Unavailable");
      tx.set(record.ref, { count: count + 1, until: reset ? now + 15 * 60 * 1000 : record.get("until") });
    }
  });
}

// Use the platform's client address, never an untrusted header or a raw address in storage.
export async function networkAttempt(config: Settings, address: string | undefined) {
  if (!address || address.length > 100) throw new Error("Unavailable");
  const key = createHmac("sha256", config.networkSalt).update(address).digest("hex");
  const ref = db().doc(`privateWorkspaceNetworkAttempts/${key}`);
  await db().runTransaction(async transaction => {
    const previous = (await transaction.get(ref)).data();
    const reset = !previous || previous.until < Date.now();
    const count = reset ? 0 : Number(previous.count);
    if (!Number.isFinite(count) || count >= 60) throw new Error("Unavailable");
    transaction.set(ref, { count: count + 1, until: reset ? Date.now() + 15 * 60 * 1000 : previous!.until });
  });
}
