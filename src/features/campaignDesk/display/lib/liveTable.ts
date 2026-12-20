import { sendToTable, type Cue } from "@/api/tablePresentation";
import type { CampaignMedia, CueChannel } from "../../types";
import type { Player } from "./player";

/** Only start following a track after an explicit, successful presentation.
 * Opening the desk, preparing the next cue or starting a session sends nothing. */
export class LiveTable {
  private slots = new Map<CueChannel, () => void>();
  private closed = false;

  constructor(private gameId: string, private failed: () => void) {}

  private send(channel: CueChannel, cue: Cue | null, starting = false) {
    void sendToTable(this.gameId, channel, cue, starting).catch(() => {
      if (!this.closed) this.failed();
    });
  }

  stop(channel: CueChannel) {
    this.slots.get(channel)?.();
    this.slots.delete(channel);
    this.send(channel, null);
  }

  release(channel?: CueChannel) {
    for (const key of this.slots.keys()) if (!channel || key === channel) this.stop(key);
  }

  // Closing one desk should not erase a different desk's display.
  detach() {
    this.closed = true;
    for (const unsubscribe of this.slots.values()) unsubscribe();
    this.slots.clear();
  }

  handout(text: string) {
    this.slots.get("screen")?.();
    this.slots.set("screen", () => {});
    this.send("screen", { kind: "handout", text, nonce: crypto.randomUUID() });
  }

  present(channel: CueChannel, media: CampaignMedia, player: Player) {
    const { kind, id: fileId, size, contentType } = media;
    if (kind === "pdf") return;
    this.slots.get(channel)?.();
    const nonce = crypto.randomUUID();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let signature = "";
    const publish = () => {
      const state = player.snapshot();
      const { position, volume, loop, muted, duck } = state;
      const playing = state.playing || state.blocked;
      const cue = { kind, fileId, size, contentType, nonce, position, playing, volume, loop, muted };
      this.send(channel, channel === "music" ? { ...cue, duck } : cue, !signature);
    };
    const follow = () => {
      const { playing, blocked, volume, loop, muted, duration, duck } = player.snapshot();
      // Give very short, non-looping sounds time to reach a listener.
      // Replacing or stopping the track cancels the pending end update.
      if (channel !== "screen" && !loop && player.ended && duration <= 6) {
        if (signature !== "ended") {
          signature = "ended";
          clearTimeout(timer);
          timer = setTimeout(publish, 6000);
        }
        return;
      }
      const next = JSON.stringify([playing || blocked, volume, loop, muted, duck, player.seekCount]);
      if (signature === next) return;
      clearTimeout(timer);
      if (!signature) publish();
      else timer = setTimeout(publish, 80);
      signature = next;
    };
    follow();
    const unsubscribe = kind === "image" ? undefined : player.subscribe(follow);
    this.slots.set(channel, () => { clearTimeout(timer); unsubscribe?.(); });
  }
}
