import { getAuth } from "firebase/auth";
import { getBlob, getStorage, ref } from "firebase/storage";
import type { CampaignScope } from "@/features/campaignDesk/types";

export async function ruleFile(file: string, scope?: CampaignScope) {
  const auth = getAuth();
  const uid = auth.currentUser?.uid;
  if (!uid) throw Error("Sign in required");
  let path = "publishedRules/beta4/" + file;
  if (scope) {
    const valid = /^[a-zA-Z0-9]{20}$/;
    if (scope.uid !== uid || scope.preview || !valid.test(scope.worldId) || !valid.test(file)) throw Error("Unavailable");
    path = "users/" + uid + "/worlds/" + scope.worldId + "/media/" + file;
  }
  const blob = await getBlob(ref(getStorage(auth.app), path));
  if (uid !== auth.currentUser?.uid) throw Error("Account changed");
  return blob;
}
