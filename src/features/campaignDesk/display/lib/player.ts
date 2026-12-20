import { loadCampaignMedia } from "@/api/campaignMedia";
import { LoopTrack } from "@/lib/audio/loopTrack";
import { primeAudio } from "@/lib/audio/context";
import type { CampaignMedia, CampaignScope, CueChannel } from "../../types";
import { Store } from "./store";

const idle = {
  title: "",
  kind: "" as "" | "image" | "video" | "audio",
  artwork: "",
  loading: false,
  playing: false,
  blocked: false,
  position: 0,
  duration: 0,
};

/** One source per channel. Audio stays in the workshop across scenes. */
export class Player extends Store<typeof idle & { volume: number; loop: boolean; muted: boolean; duck: boolean }> {
  private revision = 0;
  private node: HTMLMediaElement | HTMLImageElement | null = null;
  // Sound plays through Web Audio so loops join without a gap or click.
  private track: LoopTrack | null = null;
  private outlet: HTMLElement | null = null;
  seekCount = 0;
  private url: string | null = null;
  private delivery?: (delivered: boolean) => void;

  private settle(delivered: boolean) {
    const done = this.delivery;
    this.delivery = undefined;
    done?.(delivered);
  }

  constructor(
    private channel: CueChannel,
    private failed: (channel: CueChannel) => void,
    private permission: () => void,
  ) {
    const background = channel === "music";
    super({ ...idle, volume: background ? 45 : 80, loop: background, muted: false, duck: background });
  }

  private level = 1;
  /** Lower the music while another layer has sound (1 = full). */
  ducked(level: number) {
    this.level = level;
    this.track?.duck(level);
  }

  toggleDuck = () => { this.update({ duck: !this.state.duck }); };

  /** Whether this layer is making sound at the table right now. */
  get audible() {
    const { kind, playing, muted, volume, blocked } = this.state;
    return (kind === "video" || kind === "audio") && playing && !muted && !blocked && volume > 0;
  }

  private get transport() {
    // Elements belong to the TV's realm, so instanceof checks would fail.
    return this.track ?? (this.node && "play" in this.node ? this.node : null);
  }

  get ended() { return !!this.transport?.ended; }

  // A remote-only film has a hidden transport. Audio always plays at
  // the desk, whether or not the DM has opened a second window.
  private get silent() { return this.channel === "screen" && this.outlet?.ownerDocument === document; }

  // A video whose sound the TV window has not allowed yet plays muted, so
  // the picture never waits for a click. The first click there unmutes it.
  private get hush() { return this.silent || this.state.muted || (this.state.blocked && !this.track); }

  move(target: HTMLElement) {
    this.outlet = target;
    if (this.track) this.track.muted = this.hush;
    if (!this.node) return;
    const player = this.transport;
    const playing = player && !player.paused;
    const time = player?.currentTime ?? 0;
    (target.ownerDocument === document ? target : target.ownerDocument.body).append(this.node);
    if (player) {
      // Adopting a playing element into the popup can reload its source.
      const restore = () => { if (this.transport === player) player.currentTime = time; };
      if (time && !player.readyState) player.addEventListener("loadedmetadata", restore, { once: true });
      else if (time) restore();
      player.muted = this.hush;
      if (playing && player.paused) this.play();
    }
  }

  stop = () => {
    this.revision++;
    this.settle(false);
    this.track?.dispose();
    this.track = null;
    const player = this.transport;
    player?.pause();
    this.node?.removeAttribute("src");
    if (player && "load" in player) player.load();
    this.node?.remove();
    this.node = null;
    this.outlet = null;
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
    this.update(idle);
  };

  async cue(scope: CampaignScope, media: CampaignMedia, target: HTMLElement, delivery?: (delivered: boolean) => void) {
    if (media.kind === "pdf") return delivery?.(false);
    // Usually called from a click: let the sound start once it has loaded.
    if (media.kind === "audio") primeAudio();
    this.stop();
    this.outlet = target;
    this.delivery = delivery;
    const revision = this.revision;
    const current = () => revision === this.revision;
    const fail = () => { if (current()) this.failed(this.channel); };
    const loaded = () => {
      if (!current()) return;
      if (this.node) this.node.style.removeProperty("opacity");
      this.settle(true);
    };
    this.update({ title: media.title, kind: media.kind, loading: true });
    try {
      const blob = await loadCampaignMedia(scope, media);
      if (!current()) return;
      const doc = this.outlet.ownerDocument;
      if (!this.outlet.isConnected || doc.defaultView?.closed || document.hidden) return fail();
      this.url = URL.createObjectURL(blob);
      if (media.kind === "image") {
        const image = doc.createElement("img");
        this.node = image;
        image.alt = "";
        image.draggable = false;
        image.src = this.url;
        // A WebP may already report its dimensions while the first frame is
        // still black. Decode offscreen before replacing the welcome screen.
        await image.decode();
        if (!current()) return;
        if (!this.outlet.isConnected || this.outlet.ownerDocument.defaultView?.closed || document.hidden) return fail();
        this.move(this.outlet);
        // Reuse the decoded blob for a private DM thumbnail. Never set a
        // filename, title or description on the public image element.
        this.update({ artwork: this.url, loading: false });
        loaded();
        return;
      }

      const player = media.kind === "audio" ? new LoopTrack(blob) : doc.createElement("video");
      if (player instanceof LoopTrack) {
        this.track = player;
        player.duck(this.level);
      }
      else {
        this.node = player;
        player.playsInline = true;
        player.disablePictureInPicture = true;
        player.style.opacity = "0";
        player.controls = false;
        player.disableRemotePlayback = true;
        player.src = this.url;
      }
      player.loop = this.state.loop;
      player.muted = this.hush;
      player.volume = this.state.volume / 100;
      const sync = () => {
        if (!current()) return;
        this.update({
          position: player.currentTime,
          duration: Number.isFinite(player.duration) ? player.duration : 0,
          playing: !player.paused && !player.ended,
          loading: !this.state.blocked && player.readyState < player.HAVE_CURRENT_DATA,
        });
      };
      player.addEventListener("error", fail);
      player.addEventListener("loadeddata", () => { sync(); loaded(); });
      for (const type of ["loadedmetadata", "durationchange", "timeupdate", "playing", "pause", "ended"]) {
        player.addEventListener(type, sync);
      }
      this.move(this.outlet);
      this.play();
    } catch {
      fail();
    }
  }

  play = () => {
    const player = this.transport;
    if (!player) return;
    void player.play().then(() => {
      if (this.transport !== player || !this.state.blocked) return;
      this.update({ blocked: false });
      this.permission();
    }).catch((error: unknown) => {
      if (this.transport !== player) return;
      const name = error && typeof error === "object" && "name" in error ? error.name : "";
      if (name === "AbortError") return;
      if (name !== "NotAllowedError") return this.failed(this.channel);
      this.update({ blocked: true, playing: false, loading: false });
      this.permission();
      // Muted playback is always allowed: start the picture without sound.
      if (player instanceof LoopTrack || player.muted) return;
      player.muted = true;
      void player.play().catch(() => undefined);
    });
  };

  /** A click or key press in the TV window: turn its sound on. */
  unlock = () => {
    const player = this.transport;
    if (!player || !this.state.blocked) return;
    player.muted = this.silent || this.state.muted;
    this.play();
  };

  toggle = () => {
    if (this.state.playing) this.transport?.pause();
    else this.play();
  };

  seek(position: number) {
    const player = this.transport;
    if (!player || !this.state.duration) return;
    player.currentTime = position;
    this.seekCount++;
    // Publish synchronously so React keeps the requested slider value until
    // the media element finishes seeking and emits its next timeupdate.
    this.update({ position });
  }

  volume(volume: number) {
    this.update({ volume });
    if (this.transport) this.transport.volume = volume / 100;
  }

  mute = () => {
    this.update({ muted: !this.state.muted });
    if (this.transport) this.transport.muted = this.hush;
  };

  repeat = () => {
    this.update({ loop: !this.state.loop });
    if (this.transport) this.transport.loop = this.state.loop;
  };
}
