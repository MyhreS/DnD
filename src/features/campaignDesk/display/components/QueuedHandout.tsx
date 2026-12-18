import { useSyncExternalStore } from "react";
import type { MediaQueue } from "../lib/queue";

/** Show only copies of the current player text. An edit is a new draft. */
export function QueuedHandout({ queue, text }: { queue: MediaQueue; text: string }) {
  const { items } = useSyncExternalStore(queue.subscribe, queue.snapshot);
  const draft = text.trim();
  const count = items.filter(({ media }) => media.kind === "handout" && media.text === draft).length;
  return <span className="queued-handout" aria-live="polite">{count ? " · Queued ×" + count : ""}</span>;
}
