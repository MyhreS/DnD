import { useLayoutEffect } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/authStore";

function parentPage(path: string, search: string, from?: string) {
  const params = new URLSearchParams(search);
  if (path === "/profile" && from?.startsWith("/") && !from.startsWith("//")) return from;
  if (path === "/play/hunter/games" || path === "/game") {
    if (!params.has("session") && !params.has("campaign")) return "/play/hunter";
    params.delete("campaign");
    params.delete("panel");
    params.delete("session");
    return params.size ? `${path}?${params}` : path;
  }
  if (path === "/codex/documents") return "/codex";
  if (path === "/codex" && ["q", "source", "group"].some((key) => params.has(key))) {
    return from === "/codex/documents" ? from : "/codex";
  }
  return "/";
}

export function MainLayout() {
  const { pathname, search, state } = useLocation();
  const signedIn = useAuthStore((s) => s.status === "allowed");
  const gameStep = pathname.startsWith("/play/") || pathname === "/game" ? search : "";
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname, gameStep]);
  const back = parentPage(pathname, search, state?.from);
  const params = new URLSearchParams(search);
  const inSession = (pathname === "/play/hunter/games" || pathname === "/game") && (params.has("session") || params.has("campaign"));
  const backLabel = inSession ? (pathname === "/game" ? "My sessions" : "Campaigns") : "Back";
  return (
    <div className="realm">
      <header className="realm-header">
        <Link to={back} replace aria-label={backLabel}>‹ {backLabel}</Link>
        {signedIn && pathname !== "/profile" && (
          <Link to="/profile" state={{ from: pathname + search }}>Settings</Link>
        )}
        {!signedIn && <Link to="/">Sign in</Link>}
      </header>
      <main className="realm-body" key={pathname}>
        <Outlet />
      </main>
    </div>
  );
}
