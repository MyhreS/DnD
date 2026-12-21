import { lazy, useState } from "react";
import { Route, Routes, useLocation, type Location } from "react-router-dom";
import { DeskVisit, useVisitScope } from "./lib/visit";

const CampaignRoute = lazy(() => import("./CampaignRoute").then((m) => ({ default: m.CampaignRoute })));
const path = "/play/dm";

/** The DM workshop, kept mounted once opened. Leaving it (main menu, Hunters,
 * the Codex, the big-screen board) only hides it, at the address it was left
 * at, so the Session screen keeps its window, picture, sound and initiative,
 * and the private DM screen stays open. Coming back shows the same desk,
 * still attached to both windows. Signing out unmounts it with the app. */
export function KeptDesk() {
  const location = useLocation();
  const shown = location.pathname === path;
  const [kept, keep] = useState<Location | null>(null);
  const visit = useVisitScope(shown);
  if (shown && kept !== location) keep(location);
  const at = shown ? location : kept;
  if (!at) return null;
  return (
    <div className="kept-desk" hidden={!shown} style={shown ? { display: "contents" } : undefined}>
      <DeskVisit.Provider value={visit}>
        {/* No Suspense of its own: the app's boundary keeps the old page up
            during a navigation until the desk has loaded, so pages turn cleanly. */}
        <Routes location={at}>
          <Route path={path} element={<CampaignRoute />} />
        </Routes>
      </DeskVisit.Provider>
    </div>
  );
}
