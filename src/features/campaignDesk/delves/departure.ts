import type { Plan } from "./model";
export const unsavedDesigns = new WeakSet<NonNullable<Plan["drawing"]>>();
export function hasDesigns(plans: Record<string, Plan>) {
  return Object.values(plans).some(
    (p) => p.drawing && unsavedDesigns.has(p.drawing),
  );
}
// Session and chapter changes retain the same provider and save queue.
export function leavesWorld(current: URL, next: URL) {
  return (
    current.origin !== next.origin ||
    current.pathname !== next.pathname ||
    ["world", "preview"].some(
      (k) => current.searchParams.get(k) !== next.searchParams.get(k),
    )
  );
}
export function guardDeparture(unsaved: () => boolean) {
  function warn(event: BeforeUnloadEvent) {
    if (!unsaved()) return;
    event.preventDefault();
    event.returnValue = true;
  }
  function stay(url: string) {
    if (
      !unsaved() ||
      !leavesWorld(new URL(location.href), new URL(url, location.href))
    )
      return false;
    return !window.confirm(
      "There are unsaved dungeon changes. Save any open drafts and wait for map saves to finish. Leaving may discard them. Choose Cancel to stay and check Delves, or OK to leave.",
    );
  }
  function click(event: MouseEvent) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const a =
      event.target instanceof Element
        ? event.target.closest<HTMLAnchorElement>("a[href]")
        : null;
    if (
      !a ||
      a.hasAttribute("download") ||
      (a.target && a.target !== "_self") ||
      a.origin !== location.origin
    )
      return;
    if (stay(a.href)) {
      event.preventDefault();
      event.stopPropagation();
    }
  }
  // BrowserRouter handles links directly. Only handle cancellable Back/Forward
  // traversals here, never pushState or replaceState after a router update.
  const navigation = (window as Window & { navigation?: EventTarget })
    .navigation;
  function traverse(event: Event) {
    const e = event as Event & {
      navigationType: string;
      destination: { url: string; sameDocument: boolean };
    };
    if (
      e.cancelable &&
      !e.defaultPrevented &&
      e.navigationType === "traverse" &&
      e.destination.sameDocument &&
      stay(e.destination.url)
    )
      e.preventDefault();
  }
  window.addEventListener("beforeunload", warn);
  document.addEventListener("click", click, true);
  navigation?.addEventListener("navigate", traverse);
  return () => {
    window.removeEventListener("beforeunload", warn);
    document.removeEventListener("click", click, true);
    navigation?.removeEventListener("navigate", traverse);
  };
}
