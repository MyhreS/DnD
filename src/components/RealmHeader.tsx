import { Link, useLocation } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/authStore";

/** The main-menu top bar: Back on the far left, Settings on the right. */
export function RealmHeader({ back, label = "Back" }: { back: string; label?: string }) {
  const { pathname, search } = useLocation();
  const signedIn = useAuthStore((s) => s.status === "allowed");
  return (
    <header className="realm-header">
      <Link to={back} replace aria-label={label}>‹ {label}</Link>
      {signedIn && pathname !== "/profile" && (
        <Link to="/profile" state={{ from: pathname + search }}>Settings</Link>
      )}
      {!signedIn && <Link to="/">Sign in</Link>}
    </header>
  );
}
