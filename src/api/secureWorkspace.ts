import { httpsCallable } from "firebase/functions";
import { auth, functions } from "@/lib/firebase";
export type WorkspaceAccess = { available: false } | { available: true; label: string; url: string };
const access = httpsCallable<undefined, WorkspaceAccess>(functions, "getPrivateWorkspaceAccess");
const revoke = httpsCallable<undefined, {ok: boolean}>(functions, "revokePrivateWorkspaceSessions");
export async function getWorkspaceAccess(): Promise<WorkspaceAccess> {
  const user = auth.currentUser;
  const result = (await access()).data;
  if (!user || auth.currentUser !== user) return { available: false };
  if (result.available) await user.getIdToken(true);
  return result;
}

// The server determines whether this identity has a grant. Never rely on a
// custom claim, a previously visited route, or a browser storage flag.
export async function lockWorkspaceSessions(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const { data } = await revoke();
  if (data?.ok !== true || auth.currentUser !== user) throw new Error("Could not confirm sign-out.");
}
