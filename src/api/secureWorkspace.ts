import { httpsCallable } from "firebase/functions";
import type { User } from "firebase/auth";
import { auth, functions } from "@/lib/firebase";
export type WorkspaceAccess = { available: false } | { available: true; label: string; url: string };
const access = httpsCallable<undefined, WorkspaceAccess>(functions, "getPrivateWorkspaceAccess");
const revoke = httpsCallable<undefined, {ok: boolean}>(functions, "revokePrivateWorkspaceSessions");
// Only a sign-out hint. Never cache the launch URL or use this to grant access.
const launchers = new WeakSet<User>();
export function rememberWorkspaceUser(user: User) { launchers.add(user); }
export async function shouldLockWorkspace(user: User) {
  return launchers.has(user) || (await user.getIdTokenResult()).claims.protectedWorkspace === true;
}
export async function getWorkspaceAccess(): Promise<WorkspaceAccess> {
  const user = auth.currentUser;
  const result = (await access()).data;
  if (!user || auth.currentUser !== user) return { available: false };
  if (result.available) {
    rememberWorkspaceUser(user);
    await user.getIdToken(true);
  }
  return result;
}
export async function lockWorkspaceSessions(): Promise<void> { await revoke(); }
