import { loadCampaignMedia } from "@/api/campaignMedia";
import type { CampaignMedia, CampaignScope, CueChannel } from "../../types";
import { Store } from "./store";

const idle = {
  title: "",
  loading: false,
  playing: false,
  blocked: false,
  position: 0,
  duration: 0,
};

/** One replaceable source per channel. Its lifetime is independent of the
 * current desk chapter, but never longer than the receiving window's. */
export class Player extends Store<typeof idle & { volume: number; loop: boolean; muted: boolean }> {
  private revision = 0;
  private node: HTMLMediaElement | HTMLImageElement | null = null;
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
    const background = channel === "music" || channel === "ambience";
    super({ ...idle, volume: background ? 45 : 80, loop: background, muted: false });
  }

  private get transport() {
    // Elements belong to the TV's realm, so instanceof checks would fail.
    return this.node && "play" in this.node ? this.node : null;
  }

  stop = () => {
    this.revision++;
    this.settle(false);
    const player = this.transport;
    player?.pause();
    this.node?.removeAttribute("src");
    player?.load();
    this.node?.remove();
    this.node = null;
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
    this.update(idle);
  };

  async cue(scope: CampaignScope, media: CampaignMedia, target: HTMLElement, delivery?: (delivered: boolean) => void) {
    if (media.kind === "pdf") return delivery?.(false);
    this.stop();
    this.delivery = delivery;
    const revision = this.revision;
    const current = () => revision === this.revision;
    const fail = () => { if (current()) this.failed(this.channel); };
    const loaded = () => {
      if (!current()) return;
      if (this.node) this.node.style.removeProperty("opacity");
      this.settle(true);
    };
    if (media.kind !== "image") this.update({ title: media.title, loading: true });
    try {
      const blob = await loadCampaignMedia(scope, media);
      if (!current()) return;
      const doc = target.ownerDocument;
      if (!target.isConnected || doc.defaultView?.closed || document.hidden) return fail();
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
        if (!target.isConnected || doc.defaultView?.closed || document.hidden) return fail();
        doc.body.append(image);
        loaded();
        return;
      }

      const player = doc.createElement(media.kind);
      this.node = player;
      if ("playsInline" in player) {
        player.playsInline = true;
        player.disablePictureInPicture = true;
        player.style.opacity = "0";
      }
      player.controls = false;
      player.disableRemotePlayback = true;
      player.loop = this.state.loop;
      player.muted = this.state.muted;
      player.volume = this.state.volume / 100;
      const sync = () => {
        if (!current()) return;
        this.update({
          position: player.currentTime,
          duration: Number.isFinite(player.duration) ? player.duration : 0,
          playing: !player.paused && !player.ended,
          loading: false,
        });
      };
      player.onerror = fail;
      player.onloadeddata = loaded;
      player.onloadedmetadata = player.ondurationchange = player.ontimeupdate = sync;
      player.onplaying = player.onpause = player.onended = sync;
      player.src = this.url;
      doc.body.append(player);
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
    });
  };

  toggle = () => {
    if (this.state.playing) this.transport?.pause();
    else this.play();
  };

  seek(position: number) {
    const player = this.transport;
    if (!player || !this.state.duration) return;
    player.currentTime = position;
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
    if (this.transport) this.transport.muted = this.state.muted;
  };

  repeat = () => {
    this.update({ loop: !this.state.loop });
    if (this.transport) this.transport.loop = this.state.loop;
  };
}
