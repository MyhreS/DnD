import { ArtworkWorld } from "./artwork/ArtworkWorld";
import { TurnHunter } from "./TurnHunter";
import { hunterArt, hunterAtlas } from "./hunterArt";
import { preload } from "react-dom";
import { useLocation } from "react-router-dom";
import { useFocus } from "./useHunterScene";
import { usePlayerStore } from "@/features/hunter/store/playerStore";
import { portraitLook } from "@/features/hunter/lib/papersheet";
import "./world.css";

export function World({ onReady }: { onReady: (value: boolean) => void }) {
  const { pathname, search } = useLocation();
  const params = new URLSearchParams(search);
  const path = pathname === "/character" ? "/play/hunter" : pathname;
  const view = params.has("session") ? "/session" : params.has("world") ? "/world" : path;
  const { appearanceId, hunterId } = useFocus();
  const playerId = usePlayerStore((s) => s.card?.id);
  const roster = usePlayerStore((s) => s.card ? portraitLook(s.card)?.id : undefined);
  // Warm only the selected hunter while the paintings decode. Standalone
  // installs can subsequently load every costume from the offline cache.
  if (roster) {
    const url = hunterAtlas(roster);
    const portrait = hunterArt(roster);
    if (url && portrait) {
      preload(url, { as: "image", crossOrigin: "anonymous" });
      preload(portrait, { as: "image" });
    }
  }
  const editing = appearanceId !== null;
  const hunter = editing || view === "/play/hunter";
  const place = hunter
    ? "chapel"
    : view.startsWith("/codex")
      ? "archive"
      : view.startsWith("/play/") || view === "/status" || view === "/session" || view === "/world"
        ? "council"
        : "citadel";
  const room = editing ? "sheet" : place;
  return (
    <>
      <div className="hunt-world" data-path={editing ? "/sheet" : view} aria-hidden="true">
        <ArtworkWorld room={room} model={appearanceId || roster} hunterId={hunterId ?? playerId} onReady={onReady} />
      </div>
      {view === "/play/hunter" && roster && !editing && <TurnHunter key={roster} />}
    </>
  );
}
