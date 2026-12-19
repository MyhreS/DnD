import { useEffect, useRef, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { useCombatStore } from "@/features/play/store/combatStore";
import type { Combatant, Game } from "@/types";

const item = "[data-order-id]";

function move(ids: string[], from: number, to: number) {
  const result = [...ids];
  result.splice(to, 0, ...result.splice(from, 1));
  return result;
}

// A folded phone desk scrolls the page itself. With Controls open the
// chapter scrolls instead, and the desktop has a separate scrolling roster.
function scrollPane(list: HTMLElement) {
  if (list.matches("ol")) return list;
  for (let parent = list.parentElement; parent; parent = parent.parentElement) {
    if (parent.scrollHeight > parent.clientHeight && /^(auto|scroll)$/.test(getComputedStyle(parent).overflowY)) return parent;
  }
  return document.scrollingElement;
}

/** Both initiative rails and the roster use the same saved order. Pointer
 * capture keeps a drop on its original list, even after scrolling. */
export function useTurnReorder(game: Game, order: Combatant[], enabled: boolean) {
  const reorder = useCombatStore(state => state.reorder);
  const cancel = useRef<(() => void) | null>(null);
  const suppress = useRef(false);
  const ids = order.map(row => row.id);
  const version = JSON.stringify([game.id, game.combat?.revision, ids]);
  useEffect(() => () => cancel.current?.(), [version, enabled]);

  function start(e: PointerEvent<HTMLElement>) {
    if (!e.isPrimary || e.button !== 0 || !(e.target instanceof Element)) return;
    suppress.current = false;
    const row = e.target.closest<HTMLElement>(item);
    if (!row || e.target.closest("input, select, textarea, details, a, [popover]")) return;
    if (e.target.closest("button") && !row.matches("button")) return;
    if (e.pointerType === "touch" && !e.target.closest("[data-grip]")) return;
    const list = row.closest<HTMLElement>("ol, .battle-order");
    if (!list) return;
    const items = Array.from(list.querySelectorAll<HTMLElement>(item));
    const from = items.indexOf(row);
    if (from < 0 || items.length !== ids.length) return;
    const horizontal = list.matches("ol") && getComputedStyle(list).display === "flex";
    const pane = scrollPane(list);
    const bar = pane === document.scrollingElement ? list.closest(".campaign-desk")?.querySelector(".desk-bar") : null;
    const pointer = e.pointerId;
    const origin = horizontal ? e.clientX : e.clientY;
    let to = from;
    let pos = origin;
    let frame = 0;

    function track() {
      const index = items.findIndex(node => {
        const rect = node.getBoundingClientRect();
        return pos < (horizontal ? rect.right : rect.bottom);
      });
      delete items[to].dataset.drop;
      to = index === -1 ? items.length - 1 : index;
      if (to !== from) items[to].dataset.drop = to < from ? "before" : "after";
      if (!pane) return;
      const box = pane.getBoundingClientRect();
      const start = horizontal ? box.left : Math.max(0, box.top, bar?.getBoundingClientRect().bottom ?? 0);
      const end = horizontal ? box.right : Math.min(innerHeight, box.bottom);
      const amount = pos < start + 24 ? -8 : pos > end - 24 ? 8 : 0;
      if (!amount) return;
      const axis = horizontal ? "scrollLeft" : "scrollTop";
      const prior = pane[axis];
      pane[axis] += amount;
      if (pane[axis] !== prior) frame = requestAnimationFrame(track);
    }

    function drag(event: globalThis.PointerEvent) {
      if (event.pointerId !== pointer) return;
      pos = horizontal ? event.clientX : event.clientY;
      if (!suppress.current && Math.abs(pos - origin) < 6) return;
      suppress.current = true;
      items[from].dataset.dragging = "";
      cancelAnimationFrame(frame);
      track();
    }

    function finish(event: globalThis.PointerEvent) {
      if (event.pointerId !== pointer) return;
      stop();
      if (event.type === "pointerup" && to !== from) void reorder(game, move(ids, from, to));
    }
    function escape(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") stop();
    }
    function stop() {
      cancel.current = null;
      cancelAnimationFrame(frame);
      delete items[from].dataset.dragging;
      delete items[to].dataset.drop;
      items[from].removeEventListener("pointermove", drag);
      items[from].removeEventListener("pointerup", finish);
      items[from].removeEventListener("lostpointercapture", finish);
      items[from].removeEventListener("pointercancel", finish);
      window.removeEventListener("keydown", escape);
      if (items[from].hasPointerCapture(pointer)) items[from].releasePointerCapture(pointer);
    }

    cancel.current?.();
    cancel.current = stop;
    row.setPointerCapture(pointer);
    row.addEventListener("pointermove", drag);
    row.addEventListener("pointerup", finish);
    row.addEventListener("lostpointercapture", finish);
    row.addEventListener("pointercancel", finish);
    window.addEventListener("keydown", escape);
  }

  function keyboard(e: KeyboardEvent<HTMLElement>) {
    if (!e.altKey || !(e.target instanceof HTMLElement) || !e.target.matches(item)) return;
    const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const from = ids.indexOf(e.target.dataset.orderId!);
    const to = from + step;
    if (from >= 0 && to >= 0 && to < ids.length) void reorder(game, move(ids, from, to));
  }

  function click(e: MouseEvent<HTMLElement>) {
    if (suppress.current && e.detail > 0) {
      e.preventDefault();
      e.stopPropagation();
    }
    suppress.current = false;
  }

  // A committed drop can temporarily lock the controls before the browser
  // dispatches its synthetic click. Never let that click select a new turn.
  return enabled && order.length > 1
    ? { onPointerDown: start, onClickCapture: click, onKeyDown: keyboard }
    : { onClickCapture: click };
}
