import { useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import type { Room } from "../page";
import { paperFor } from "../illumination";
import { bookTurn } from "../pageTurn";

// Text search, auth parameters, selected model and other live changes are
// not separate leaves. Use game hierarchy rather than browser history
// because the in-game Back action replaces the current history entry.
function folio(room: Room, path: string, search: string) {
  const params = new URLSearchParams(search);
  let depth = path === "/" ? 0 : 1;
  // A sheet can also open over a live session (depth 4).
  // Campaigns embed the hunter's sheet in the page; they keep their own depth.
  const campaigns = path === "/play/hunter/games" && !params.has("session");
  if (path === "/profile" || (room === "sheet" && !campaigns)) depth = 5;
  else if (path === "/codex" && params.has("source")) depth = 3;
  else if (path === "/codex" && params.has("group")) depth = 2;
  else if (path === "/codex/documents") depth = 2;
  else if (params.has("session") || path === "/play/dm/board") depth = 4;
  else if (params.has("world")) depth = params.has("new") ? 3 : 2;
  // Hunter (1) → Campaigns (2) → one campaign (3): each is a leaf of its own.
  else if (path === "/play/hunter/games") depth = params.has("campaign") ? 3 : 2;
  const detail = ["session", "world", "source", "group", "hunter", "campaign"].map((k) => params.get(k));
  return { id: JSON.stringify([path, room, depth, ...detail]), depth, sheet: params.get("sheet") };
}

export function useFolio(room: Room, onReady: (ok: boolean) => void) {
  const stage = useRef<HTMLDivElement>(null);
  const leaf = useRef<HTMLCanvasElement>(null);
  const ink = useRef<HTMLDivElement>(null);
  const { pathname, search } = useLocation();
  const { id, depth, sheet } = folio(room, pathname, search);
  const [from, setFrom] = useState({ id, depth, room });
  const ready = useRef(false);
  // A turn belongs to the page it leaves. If the destination settles a commit
  // later (an embedded sheet sets the room, the address catches up), the same
  // turn goes on from where it is instead of starting over.
  const began = useRef({ from: "", at: 0 });
  const moving = from.id !== id;
  const direction = depth < from.depth ? "backward" : "forward";
  const liveGames = pathname === "/play/hunter/games" && depth === 2;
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
    if (!moving) {
      // Turned, or back where it started: the next turn starts afresh.
      began.current = { from: "", at: 0 };
      return;
    }
    const root = stage.current!,
      canvas = leaf.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const frontPanel = root.querySelector<HTMLElement>("[data-front]")!;
    const finish = () => setFrom({ room, id, depth });
    if (!ready.current || motion.matches || document.hidden) {
      finish();
      return;
    }
    const turn = bookTurn(canvas, frontPanel, direction, direction === "forward" ? room : from.room);
    if (!turn) {
      finish();
      return;
    }
    const incoming = document.querySelectorAll<HTMLElement>(
      "#root > :not(.hunt-world, [inert]), body > :is(.character-editor-modal, .game-dialog-backdrop):not([inert])",
    );
    for (const node of incoming) node.inert = true;
    const draw = (progress: number) => {
      const eased = turn.draw(progress);
      if (from.depth !== depth) root.style.setProperty("--turn", String(eased));
    };
    if (began.current.from !== from.id) began.current = { from: from.id, at: 0 };
    const length = room === from.room ? 850 : 1120;
    const at = (now: number) => Math.min(1, (now - (began.current.at ||= now)) / length);
    draw(began.current.at ? at(performance.now()) : 0);
    let frame = 0;
    const advance = (now: number) => {
      const progress = at(now);
      draw(progress);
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
      for (const node of incoming) node.inert = false;
      root.style.removeProperty("--turn");
      motion.removeEventListener("change", finish);
      document.removeEventListener("keydown", escape);
      document.removeEventListener("visibilitychange", finish);
      window.removeEventListener("resize", finish);
    };
  }, [moving, depth, direction, id, room, from]);
  return { stage, leaf, ink, id, sheet, from, moving, direction, depth, liveGames };
}
