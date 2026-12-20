import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/authStore";
import { SignOutIcon } from "@/components/icons";
import "./profile.css";

/** Settings holds the account only: who is signed in, and logging out. */
export function ProfilePage() {
  const signOut = useAuthStore((s) => s.signOut);
  const user = useAuthStore((s) => s.user);
  const member = useAuthStore((s) => s.member);
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const name = [member?.firstName, member?.lastName].filter(Boolean).join(" ") || user?.displayName || "Hunter";
  const email = user?.email ?? member?.email ?? "";

  async function logOut() {
    setSigningOut(true);
    setSignOutError("");
    try {
      await signOut();
      navigate("/", { replace: true });
    } catch {
      setSignOutError("Could not log out. Check your connection and try again.");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <section className="account-panel" aria-labelledby="settings-title">
      <p className="account-eyebrow">Account</p>
      <h1 id="settings-title" className="page-title">Settings</h1>
      <dl className="account-identity">
        <dt>Signed in as</dt>
        <dd className="account-name">{name}</dd>
        {email && <dd className="account-email">{email}</dd>}
      </dl>
      <button type="button" className="btn btn-ghost account-logout" disabled={signingOut} onClick={logOut}>
        <SignOutIcon width={18} height={18} />
        {signingOut ? "Logging out…" : "Log out"}
      </button>
      {signOutError && <p className="account-error" role="alert">{signOutError}</p>}
    </section>
  );
}
