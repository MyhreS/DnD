import { useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { usePrintedPage, type Room } from "../page";
import { paperFor } from "../illumination";
import { bookTurn } from "../pageTurn";

// Text search, auth parameters, selected model and other live changes are
// not separate leaves. Use game hierarchy rather than browser history
// because the in-game Back action replaces the current history entry.
function folio(room: Room, path: string, search: string) {
  const params = new URLSearchParams(search);
  let depth = path === "/" ? 0 : 1;
  if (path === "/profile") depth = 5;
  else if (room === "sheet") depth = 4;
  else if (path === "/codex" && params.has("source")) depth = 3;
  else if (path === "/codex" && params.has("group")) depth = 2;
  else if (path === "/codex/documents") depth = 2;
  else if (params.has("session") || path === "/play/dm/board") depth = 4;
  else if (params.has("world")) depth = params.has("new") ? 3 : 2;
  else if (path === "/play/hunter/games") depth = 2;
  const detail = ["session", "world", "source", "group", "hunter"].map((k) => params.get(k));
  return { id: JSON.stringify([path, room, depth, ...detail]), room, depth };
}

export function useFolio(room: Room, onReady: (ok: boolean) => void) {
  const stage = useRef<HTMLDivElement>(null);
  const leaf = useRef<HTMLCanvasElement>(null);
  const location = useLocation();
  const { pathname, search } = location;
  const { id, depth } = folio(room, pathname, search);
  const [from, setFrom] = useState({ id, depth, room });
  const ready = useRef(false);
  const moving = from.id !== id;
  const direction = depth < from.depth ? "backward" : "forward";
  const liveGames = pathname === "/play/hunter/games" && depth === 2;
  // Keep the old route alive under the paper, without cloning the form
  // fields, IDs or subscriptions of a second copy of the page.
  useLayoutEffect(() => () => usePrintedPage.setState({ page: undefined }), []);
  useLayoutEffect(() => {
    if (!moving) usePrintedPage.setState({ page: location });
  }, [location, moving]);
  useLayoutEffect(() => {
    if (ready.current) return;
    const root = stage.current!;
    let disposed = false;
    const done = () => {
      if (disposed || ready.current) return;
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches && leaf.current) {
        paperFor(leaf.current, "citadel");
      }
      ready.current = true;
      onReady(true);
    };
    // The actual image elements stay mounted so later page turns can
    // reveal a decoded painting immediately, even without a network.
    const plates = Array.from(root.querySelectorAll<HTMLImageElement>(".artwork-paint img"));
    const timer = window.setTimeout(done, 8000);
    void Promise.allSettled(plates.map((plate) => plate.decode())).then(done);
    return () => {
      disposed = true;
      clearTimeout(timer);
    };
  }, [onReady]);

  useLayoutEffect(() => {
    if (!moving) return;
    const root = stage.current!,
      canvas = leaf.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const frontPanel = from.room === room ? null : root.querySelector<HTMLElement>("[data-front]");
    const finish = () => setFrom({ room, id, depth });
    if (!ready.current || motion.matches || document.hidden) {
      finish();
      return;
    }
    const routing = usePrintedPage.getState().page?.key !== location.key;
    const ink =
      routing && from.room !== "sheet" && room !== "sheet"
        ? document.querySelector<HTMLElement>("#root > :is(.title-screen, .realm, .campaign-desk)")
        : null;
    const turn = bookTurn(canvas, frontPanel, direction, ink, direction === "forward" ? room : from.room);
    if (!turn) {
      finish();
      return;
    }
    const draw = (progress: number) => {
      const eased = turn.draw(progress);
      if (from.depth !== depth) root.style.setProperty("--turn", String(eased));
    };
    draw(0);
    // The free edge covers the text early on a forward turn. In reverse
    // the crease must cross the whole page, so use the settled route above.
    let publishEarly = routing && (direction === "forward" || !ink);
    let frame = 0,
      start = 0;
    const advance = (now: number) => {
      start ||= now;
      const progress = Math.min(1, (now - start) / (room === from.room ? 850 : 1120));
      draw(progress);
      if (publishEarly && progress >= 0.52) {
        publishEarly = false;
        usePrintedPage.setState({ page: location });
      }
      if (progress < 1) frame = requestAnimationFrame(advance);
      else finish();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish();
    };
    frame = requestAnimationFrame(advance);
    const timeout = window.setTimeout(finish, 2400);
    motion.addEventListener("change", finish);
    document.addEventListener("keydown", escape);
    document.addEventListener("visibilitychange", finish);
    window.addEventListener("resize", finish);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
      turn.dispose();
      root.style.removeProperty("--turn");
      motion.removeEventListener("change", finish);
      document.removeEventListener("keydown", escape);
      document.removeEventListener("visibilitychange", finish);
      window.removeEventListener("resize", finish);
    };
  }, [moving, depth, direction, id, room, from, location]);
  return { stage, leaf, from, moving, direction, depth, liveGames };
}
