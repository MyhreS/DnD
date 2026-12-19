import { useLayoutEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { RealmHeader } from "./RealmHeader";

function parentPage(path: string, search: string, from?: string) {
  const params = new URLSearchParams(search);
  if (path === "/profile" && from?.startsWith("/") && !from.startsWith("//")) return from;
  if (path === "/play/hunter/games") {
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
  const gameStep = pathname.startsWith("/play/") ? search : "";
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname, gameStep]);
  const back = parentPage(pathname, search, state?.from);
  const params = new URLSearchParams(search);
  const inSession = pathname === "/play/hunter/games" && (params.has("session") || params.has("campaign"));
  return (
    <div className="realm">
      <RealmHeader back={back} label={inSession ? "Campaigns" : "Back"} />
      <main className="realm-body" key={pathname}>
        <Outlet />
      </main>
    </div>
  );
}
