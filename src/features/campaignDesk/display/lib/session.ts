import type { CampaignScope, CueChannel } from "../../types";
import { Player } from "./player";
import type { LiveTable } from "./liveTable";
import { canPresent, handoutLimit, MediaQueue, type Cue } from "./queue";
import { Store } from "./store";
import { openWindow, type TableWindow } from "./window";

type Scene = "ready" | "blackout" | "battle" | "chat" | "handout" | "image" | "video";
export interface Presentation {
  host: HTMLElement | null;
  scene: Scene;
  source: string;
  text: string;
  page: number;
  pages: number;
  notice: string | null;
}

const waiting = { scene: "ready" as const, source: "", text: "", page: 0, pages: 1 };
export const autoplay = "Click the TV window to allow playback.";
const hidden = "Display cleared. Keep the DM tab visible, or use two windows on a computer.";

export class DisplaySession extends Store<Presentation> {
  readonly queue = new MediaQueue(channel => this.stop(channel));
  private tv: TableWindow | null = null;
  private draft = "";
  private source: HTMLIFrameElement | null = null;
  private receiver: HTMLElement | null = null;
  private live: LiveTable | null = null;

  launcher = (frame: HTMLIFrameElement | null) => { this.source = frame; };
  remote = (host: HTMLElement | null) => { this.receiver = host; };

  share(table: LiveTable) {
    this.live = table;
    return () => {
      table.detach();
      if (this.live !== table) return;
      this.live = null;
      if (!this.tv) {
        this.clear();
        this.update({ ...waiting, notice: null });
      }
    };
  }

  private target() {
    if (!this.tv && this.live && this.receiver?.isConnected && !document.hidden) return this.receiver;
    return this.ensureWindow()?.host;
  }

  constructor(private scope: CampaignScope) {
    super({ ...waiting, host: null, notice: null });
  }

  private permission = () => {
    if (Object.values(this.players).some((player) => player.snapshot().blocked)) {
      this.update({ notice: autoplay });
    } else if (this.state.notice === autoplay) {
      this.update({ notice: null });
    }
  };

  private failed = (channel: CueChannel) => {
    this.stop(channel);
    this.update({ notice: "Couldn’t open that media. Choose it again or try another file." });
  };

  readonly players = {
    screen: new Player("screen", this.failed, this.permission),
    music: new Player("music", this.failed, this.permission),
    ambience: new Player("ambience", this.failed, this.permission),
    effect: new Player("effect", this.failed, this.permission),
  };

  private ensureWindow() {
    if (document.hidden) {
      this.update({ notice: hidden });
      return null;
    }
    if (this.tv?.available()) return this.tv;
    if (this.tv) this.close();
    const next = openWindow(
      this.source,
      () => { if (this.tv === next) this.close(); },
      () => {
        for (const player of Object.values(this.players)) {
          if (player.snapshot().blocked) player.play();
        }
      },
    );
    if (!next) {
      this.update({ notice: "Allow pop-ups for this site, then open the display again." });
      return null;
    }
    this.tv = next;
    for (const player of Object.values(this.players)) player.move(next.host);
    this.update({ host: next.host, notice: null });
    return next;
  }

  open = () => { this.ensureWindow()?.focus(); };

  private clear() {
    this.live?.release();
    for (const player of Object.values(this.players)) player.stop();
  }

  close = () => {
    const tv = this.tv;
    this.tv = null;
    this.clear();
    tv?.close();
    this.update({ ...waiting, host: null, notice: null });
  };

  hide = () => {
    if (!this.tv || !document.hidden) return;
    // Operating the visible battle pop-out can hide the desk itself. Its
    // projection is public, and pagehide, freeze and sign-out still close it.
    if (this.state.scene === "battle" && this.tv.available() && !this.tv.host.ownerDocument.hidden) return;
    // Focusing the popup may hide its opener. The welcome screen has no
    // campaign data, so it can stay up even if the DM tab is suspended.
    const presented = this.tv.host.firstElementChild;
    if (this.state.scene === "ready" && (!presented || presented.classList.contains("table-ready"))) {
      this.clear();
      return;
    }
    // Clear synchronously even if the browser immediately freezes React.
    this.tv.host.hidden = true;
    this.clear();
    this.update({ ...waiting, scene: this.state.scene === "blackout" ? "blackout" : "ready", notice: hidden });
  };

  stop = (channel: CueChannel, welcome = this.state.scene !== "blackout") => {
    this.live?.stop(channel);
    this.players[channel].stop();
    if (channel === "screen" && welcome) this.update({ ...waiting, notice: null });
    this.permission();
  };

  ready = () => this.stop("screen", true);

  blackout = () => {
    this.stop("screen", false);
    this.update({ ...waiting, scene: "blackout", notice: null });
    this.permission();
  };

  stopAll = () => {
    this.live?.stopAll();
    this.clear();
    this.update({ ...waiting, scene: this.state.scene === "blackout" ? "blackout" : "ready", notice: null });
  };

  show = (scene: "chat" | "battle" | "handout", text = "", source = "") => {
    const content = text.trim();
    if (scene === "handout" && (!content || content.length > handoutLimit)) {
      this.update({ notice: "Use between 1 and 50,000 characters for a handout." });
      return false;
    }
    const host = scene === "handout" ? this.target() : this.ensureWindow()?.host;
    if (!host) return false;
    if (scene === "handout") this.live?.handout(content);
    else this.live?.stop("screen");
    this.players.screen.stop();
    if (this.tv) this.tv.host.hidden = false;
    this.update({ ...waiting, scene, source, text: content, notice: null });
    this.permission();
    return true;
  };

  cue = (media: Cue["media"], channel: CueChannel, delivery?: (delivered: boolean) => void) => {
    if (media.kind === "handout") {
      const delivered = channel === "screen" && this.show("handout", media.text);
      return delivery?.(delivered);
    }
    if (!canPresent(media, channel)) {
      this.update({ notice: "Choose an image or video for the screen, or audio for music and effects." });
      return delivery?.(false);
    }
    const host = this.target();
    if (!host) return delivery?.(false);
    const live = this.live;
    live?.release(channel);
    const scene = media.kind;
    if (scene === "image" || scene === "video") {
      if (this.tv) this.tv.host.hidden = false;
      // Keep a visible welcome screen during downloads. A deliberate blackout
      // stays black until the image or first video frame is actually ready.
      const backdrop = this.state.scene === "blackout" ? "blackout" : "ready";
      this.update({ ...waiting, scene: backdrop, notice: null });
    } else {
      this.update({ notice: null });
    }
    const player = this.players[channel];
    void player.cue(this.scope, media, host, delivered => {
      if (delivered && (scene === "image" || scene === "video")) this.update({ ...waiting, scene });
      if (delivered && live === this.live) live?.present(channel, media, player);
      delivery?.(delivered);
    });
    this.permission();
  };

  missing = (message: string) => this.update({ notice: message });
  getDraft = () => this.draft;
  editDraft = (text: string) => { this.draft = text; };

  countPages = (pages: number) => {
    if (this.state.scene === "handout" && this.state.pages !== pages) {
      this.update({ pages, page: Math.min(this.state.page, pages - 1) });
    }
  };

  turn = (delta: number) => {
    this.update({ page: Math.min(this.state.pages - 1, Math.max(0, this.state.page + delta)) });
  };
}
