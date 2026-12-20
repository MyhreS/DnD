import { useLayoutEffect, useRef, type RefObject } from "react";

const controls = 'a[href],button:enabled,input:enabled,textarea:enabled,[tabindex]';

export function hasSheetDialog() {
  return document.querySelector(".confirm-dialog, .character-delete-dialog, .sheet-explain, .upgrade-celebration, .look-dialog[open]") !== null;
}

export function containSheetTab(root: HTMLElement, event: KeyboardEvent) {
  if (event.key !== "Tab" || event.defaultPrevented) return;
  const candidates = Array.from(root.querySelectorAll<HTMLElement>(controls))
    .filter(element => element.tabIndex >= 0 && !element.closest("[inert], [hidden]")
      && element.getClientRects().length && getComputedStyle(element).visibility !== "hidden");
  const first = candidates[0];
  const last = candidates.at(-1);
  const active = document.activeElement;
  if (!first || !last) return;
  if (active === root || !root.contains(active) || (event.shiftKey ? active === first : active === last)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
}

/** The underlying pages stay mounted but inert. Remember the trigger on each
 * page so that popping a picker returns to the same item or gear slot. */
export function useOverlayFocus(activeId: string, goBack: () => void) {
  const ref = useRef<HTMLElement>(null);
  const triggers = useRef(new Map<string, HTMLElement>());
  useLayoutEffect(() => {
    const stack = ref.current;
    const layer = stack?.querySelector<HTMLElement>(".character-sheet-page-layer.is-active");
    if (!stack || !layer) return;
    const previous = triggers.current.get(activeId);
    const linked = layer.querySelector<HTMLElement>("[data-entry] button, button[data-entry]");
    const target = previous?.isConnected && !previous.matches(":disabled") ? previous
      : linked ?? layer.querySelector<HTMLElement>(".character-sheet-back");
    target?.focus({ preventScroll: true });
    if (target === linked) target?.scrollIntoView({ block: "nearest" });

    function remember(event: Event) {
      const button = event.target instanceof Element ? event.target.closest("button") : null;
      if (button) triggers.current.set(activeId, button);
    }
    layer.addEventListener("click", remember, true);
    return () => layer.removeEventListener("click", remember, true);
  }, [activeId]);

  useLayoutEffect(() => {
    const keyboard = (event: KeyboardEvent) => {
      if (!ref.current || event.defaultPrevented || hasSheetDialog()) return;
      if (event.key === "Escape") {
        if (event.isComposing || event.target instanceof HTMLInputElement && event.target.type === "search" && event.target.value) return;
        event.preventDefault();
        event.stopPropagation();
        goBack();
      } else containSheetTab(ref.current, event);
    };
    document.addEventListener("keydown", keyboard, true);
    return () => document.removeEventListener("keydown", keyboard, true);
  }, [goBack]);
  return ref;
}

/** A compact detail lives in a portal. Capture the actual trigger before the
 * parent becomes inert, including pointer clicks in Safari. */
export function useBookFocus(covered: boolean, backRef: RefObject<HTMLButtonElement | null>) {
  const trigger = useRef<HTMLButtonElement | null>(null);
  const wasCovered = useRef(covered);
  useLayoutEffect(() => {
    const returning = wasCovered.current && !covered;
    wasCovered.current = covered;
    if (!returning) return;
    // A direct session shortcut has no originating button in the book.
    const target = trigger.current?.isConnected ? trigger.current : backRef.current;
    target?.focus({ preventScroll: true });
    trigger.current = null;
  }, [covered, backRef]);
  return (target: EventTarget) => {
    if (!(target instanceof Element)) return;
    // The upgrade prompt disappears when it opens. Return to the permanent
    // level control so that the celebration can restore focus there too.
    trigger.current = target.closest(".ledger-upgrade")?.parentElement?.querySelector<HTMLButtonElement>(".ledger-progress")
      ?? target.closest("button");
  };
}

/** Each step mounts a fresh form. Read its heading before the fields and
 * keep the current step visible in long, multi-level upgrades. */
export function useUpgradeStepFocus() {
  const heading = useRef<HTMLHeadingElement>(null);
  const current = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true });
    current.current?.scrollIntoView({ block: "nearest" });
  }, []);
  return { heading, current };
}
