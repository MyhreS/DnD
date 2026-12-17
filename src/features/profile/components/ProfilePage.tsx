import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/authStore";
import { SignOutIcon } from "@/components/icons";

export function ProfilePage() {
  const signOut = useAuthStore((s) => s.signOut);
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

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
      <h1 id="settings-title" className="page-title">Settings</h1>
      <button type="button" className="btn btn-ghost" disabled={signingOut} onClick={logOut}>
        <SignOutIcon width={18} height={18} />
        {signingOut ? "Logging out…" : "Log out"}
      </button>
      {signOutError && <p role="alert">{signOutError}</p>}
    </section>
  );
}
