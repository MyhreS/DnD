import type { CampaignMedia, CueChannel } from "../../types";
import { Store } from "./store";

export type Cue = { id: number; media: CampaignMedia; channel: CueChannel };
type State = { items: Cue[]; pending: number | null };
type Deliver = (media: CampaignMedia, channel: CueChannel, settle: (delivered: boolean) => void) => void;

export function canPresent(media: CampaignMedia, channel: CueChannel) {
  return media.kind !== "pdf" && (media.kind === "audio") === (channel !== "screen");
}

/** One private list per open campaign desk. Entries keep references to library
 * records, never large blobs, storage URLs or a connection to the TV. */
export class MediaQueue extends Store<State> {
  private sequence = 0;

  constructor(private cancel: (channel: CueChannel) => void) {
    super({ items: [], pending: null });
  }

  add = (media: CampaignMedia, channel: CueChannel) => {
    if (!canPresent(media, channel)) return;
    const entry = { id: ++this.sequence, media, channel };
    this.update({ items: [...this.state.items, entry] });
  };

  move = (id: number, delta: -1 | 1) => {
    if (this.state.pending !== null) return;
    const items = [...this.state.items];
    const i = items.findIndex(item => item.id === id);
    if (i < 0 || !items[i + delta]) return;
    [items[i], items[i + delta]] = [items[i + delta], items[i]];
    this.update({ items });
  };

  remove = (id: number) => {
    if (this.state.pending === id) return;
    this.update({ items: this.state.items.filter(item => item.id !== id) });
  };

  /** Edits and deletions from any chapter or device follow the library. */
  sync = (files: CampaignMedia[]) => {
    if (!this.state.items.length) return;
    const library = new Map(files.map(file => [file.id, file]));
    const items = this.state.items.flatMap(item => {
      const media = library.get(item.media.id);
      return media && canPresent(media, item.channel) ? [{ ...item, media }] : [];
    });
    const first = this.state.items[0];
    if (this.state.pending === first.id && first.id !== items[0]?.id) {
      // Revoke the in-flight cue too, before its download can reach the TV.
      this.cancel(first.channel);
      this.update({ items, pending: null });
    } else {
      this.update({ items });
    }
  };

  /** Only a deliberate click starts a cue. Keep it on failure, interruption
   * or a blocked popup, and never advance to another file automatically. */
  next = (deliver: Deliver) => {
    const first = this.state.items[0];
    if (!first || this.state.pending !== null) return;
    this.update({ pending: first.id });
    deliver(first.media, first.channel, delivered => {
      if (this.state.pending !== first.id) return;
      const items = delivered ? this.state.items.filter(item => item.id !== first.id) : this.state.items;
      this.update({ items, pending: null });
    });
  };
}
