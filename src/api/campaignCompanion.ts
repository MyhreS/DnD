import { httpsCallable } from "firebase/functions";
import { auth, functions } from "@/lib/firebase";
import { rememberWorkspaceUser } from "./secureWorkspace";

export interface CampaignCompanion {
  worldId: string;
  url: string;
  ready: boolean;
}

type Response = { available: false } | ({ available: true } & CampaignCompanion);
const resolve = httpsCallable<undefined, Response>(functions, "getCampaignCompanion");

/** A launch action only. The campaign app has no API for copied files or edits. */
export async function getCampaignCompanion(uid: string): Promise<CampaignCompanion | null> {
  const user = auth.currentUser;
  if (!user || user.uid !== uid || !user.emailVerified || !user.providerData.some(p => p.providerId === "google.com")) return null;
  const { data } = await resolve();
  if (!data.available || auth.currentUser !== user || !/^[A-Za-z0-9]{20}$/.test(data.worldId)
    || !/^https:\/\/[a-z0-9.-]+\.(web|run)\.app\/#campaign$/.test(data.url)) return null;
  rememberWorkspaceUser(user);
  return { worldId: data.worldId, url: data.url, ready: data.ready === true };
}
