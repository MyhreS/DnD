import { loadCampaignMedia } from "@/api/campaignMedia";
import { LoopTrack } from "@/lib/audio/loopTrack";
import { primeAudio } from "@/lib/audio/context";
import type { CampaignMedia, CampaignScope } from "../types";
import { Store } from "../display/lib/store";
import { looping, type SoundPlan } from "./soundCues";
type Slot = { id: string; file: string; track?: LoopTrack };
export class SoundDeck extends Store<{
  bed: string;
  playing: string[];
  notice: string;
}> {
  private slots = new Map<string, Slot>();
  private current?: Slot;
  constructor() {
    super({ bed: "", playing: [], notice: "" });
  }
  private sync() {
    this.update({
      bed: this.current?.id ?? "",
      playing: Array.from(this.slots.values(), (s) => s.id),
    });
  }
  private release(slot?: Slot) {
    if (!slot) return;
    slot.track?.dispose();
    if (this.current === slot) this.current = undefined;
    for (const [k, s] of this.slots) if (s === slot) this.slots.delete(k);
  }
  stop = () => {
    this.release(this.current);
    for (const s of this.slots.values()) this.release(s);
    this.update({ notice: "" });
    this.sync();
  };
  keepObjects(ids: string[]) {
    for (const s of this.slots.values())
      if (s.id.startsWith("loop:") && !ids.includes(s.id)) this.release(s);
    this.sync();
  }
  silence() {
    this.release(this.slots.get("bed"));
    this.release(this.current);
    this.sync();
  }
  private config?: SoundPlan;
  mix(plan: SoundPlan) {
    this.config = plan;
    const adjust = (s: Slot) => {
      const cue = plan.cues[s.id];
      if (!cue || cue.file !== s.file) {
        this.release(s);
        return;
      }
      if (s.track)
        s.track.volume = Math.min(
          1,
          Math.max(
            0,
            (cue.level * (looping(s.id) ? plan.ambience : plan.effects)) /
              10000,
          ),
        );
    };
    if (this.current) adjust(this.current);
    for (const s of this.slots.values()) adjust(s);
    this.sync();
  }
  async play(
    scope: CampaignScope,
    files: Map<string, CampaignMedia>,
    id: string,
  ) {
    const file = files.get(this.config?.cues[id]?.file ?? "");
    if (!file || file.kind !== "audio") {
      this.update({ notice: "Choose an available audio file in Media." });
      return;
    }
    const loop = looping(id),
      bed = loop && !id.startsWith("loop:"),
      key = bed ? "bed" : id;
    const pending = this.slots.get(key);
    if (loop && pending?.id === id && pending.file === file.id) return;
    this.release(this.slots.get(key));
    if (loop && this.current?.id === id && this.current.file === file.id) {
      this.sync();
      return;
    }
    if (!bed && this.slots.size >= 6) {
      this.update({ notice: "Too many simultaneous sounds." });
      return;
    }
    primeAudio();
    const slot: Slot = { id, file: file.id };
    this.slots.set(key, slot);
    this.update({ notice: "" });
    this.sync();
    try {
      const blob = await loadCampaignMedia(scope, file);
      if (this.slots.get(key) !== slot) return;
      const track = (slot.track = new LoopTrack(blob));
      track.loop = loop;
      this.mix(this.config!);
      track.addEventListener(
        "ended",
        () => {
          this.release(slot);
          this.sync();
        },
        { once: true },
      );
      await track.play();
      if (bed && this.slots.get(key) === slot) {
        this.release(this.current);
        this.current = slot;
        this.slots.delete(key);
        this.sync();
      }
    } catch {
      if (this.slots.get(key) !== slot) return;
      this.release(slot);
      this.sync();
      this.update({
        notice: "Could not play audio. Check Media and press Play again.",
      });
    }
  }
}
