import { httpsCallable } from "firebase/functions";
import { auth, functions } from "@/lib/firebase";

const revoke = httpsCallable<undefined, {ok: boolean}>(functions, "revokePrivateWorkspaceSessions");

// The server determines whether this identity has a grant. Never rely on a
// custom claim, a previously visited route, or a browser storage flag.
export async function lockWorkspaceSessions(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const { data } = await revoke();
  if (data?.ok !== true || auth.currentUser !== user) throw new Error("Could not confirm sign-out.");
}
