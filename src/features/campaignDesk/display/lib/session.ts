import { noteMediaSound } from "@/api/campaignMedia";
import type { CampaignMedia, CampaignScope, CueChannel } from "../../types";
import { Player } from "./player";
import type { LiveSessionScreen } from "./liveSessionScreen";
import { Store } from "./store";
import { findSessionScreen, openWindow, watchSessionScreens, type ExistingSessionScreen, type SessionScreenWindow } from "./window";
import { recall, remember, type Remembered } from "./remembered";

import type { Offer } from "./offers";

type Scene = "shop" | "ready" | "battle" | "handout" | "image" | "video";
export interface Presentation {
  host: HTMLElement | null;
  scene: Scene;
  offers?: Offer[];
  source: string;
  text: string;
  page: number;
  pages: number;
  notice: string | null;
  /** Re-attached to a screen window an earlier page (or an earlier load of
   * the screen) left open: bring back what the DM last showed. */
  resumed: boolean;
}

export const handoutLimit = 50_000;
const waiting = { offers: undefined, scene: "ready" as const, source: "", text: "", page: 0, pages: 1, resumed: false };
export const autoplay = "The session screen needs one click to turn on sound.";
export const orphaned = "The session screen reloaded. Open the session screen again to bring it back.";
const hidden = "Session screen cleared. Keep the DM tab visible, or use two windows on a computer.";

export class SessionScreenController extends Store<Presentation> {
  private screenWindow: SessionScreenWindow | null = null;
  private opening: ReturnType<typeof openWindow> = null;
  /** The cue to replay once a window that is still loading is ready. */
  private afterOpen: (() => void) | null = null;
  private source: HTMLIFrameElement | null = null;
  private receiver: HTMLElement | null = null;
  private live: LiveSessionScreen | null = null;
  /** A screen page this tab used is waiting, but the browser would not hand
   * it over (both tabs reloaded and it lost its opener): the next open
   * brings back what was on screen. */
  private orphan = false;

  launcher = (frame: HTMLIFrameElement | null) => { this.source = frame; };
  remote = (host: HTMLElement | null) => { this.receiver = host; };

  share(table: LiveSessionScreen) {
    this.live = table;
    return () => {
      table.detach();
      if (this.live !== table) return;
      this.live = null;
      if (!this.screenWindow) {
        this.clear();
        this.update({ ...waiting, notice: null });
      }
    };
  }

  private target(retry?: () => void) {
    if (!this.screenWindow && !this.opening && this.live && this.receiver?.isConnected && !document.hidden) return this.receiver;
    return this.ensureWindow(retry)?.host;
  }

  /** The campaign name, for the screen window's title. */
  private title = "";
  rename = (title: string) => { this.title = title; };

  constructor(private scope: CampaignScope) {
    super({ ...waiting, host: null, notice: null });
    // One audio source at a time: a video with sound takes over from the
    // plain audio track, which stops.
    const { screen, music } = this.players;
    screen.subscribe(() => { if (this.videoSound && music.snapshot().kind) this.stop("music"); });
  }

  private permission = () => {
    if (this.players.screen.snapshot().blocked) {
      this.update({ notice: autoplay });
    } else if (this.state.notice === autoplay) {
      this.update({ notice: null });
    }
  };

  private failed = (channel: CueChannel) => {
    this.stop(channel);
    this.update({ notice: "Couldn’t open that media. Choose it again or try another file." });
  };

  // An older video learns whether it has sound the first time it is shown.
  private heard = (media: CampaignMedia, sound: boolean) => {
    void noteMediaSound(this.scope, media.id, sound).catch(() => undefined);
  };

  readonly players = {
    screen: new Player("screen", this.failed, this.permission, this.heard),
    music: new Player("music", this.failed, this.permission),
  };

  /** The open table window, or null while it is opening. A cue made while
   * the screen page loads is replayed (latest wins) once it is ready. */
  private ensureWindow(retry?: () => void, reuse: ExistingSessionScreen | null = null) {
    if (this.screenWindow?.available()) return this.screenWindow;
    if (document.hidden && !reuse) {
      this.update({ notice: hidden });
      return null;
    }
    if (this.screenWindow) this.close();
    if (retry) this.afterOpen = retry;
    if (this.opening) return null;
    let opened: SessionScreenWindow | null = null;
    const opening = openWindow(this.source, this.title, {
      ready: (next) => {
        opened = next;
        if (this.opening !== opening) return next.close();
        this.opening = null;
        this.screenWindow = next;
        this.players.screen.move(next.host);
        const resumed = !!reuse || this.orphan;
        this.orphan = false;
        this.update({ host: next.host, notice: null, resumed });
        // A new window starts at the hall, so a later reload does too.
        if (!resumed) remember(this.scope, { scene: "ready" });
        const replay = this.afterOpen;
        this.afterOpen = null;
        replay?.();
      },
      failed: () => {
        if (this.opening !== opening) return;
        this.opening = null;
        this.afterOpen = null;
      },
      lost: () => { if (opened && this.screenWindow === opened) this.close(); },
      retryPlayback: () => {
        this.players.screen.unlock();
      },
    }, reuse);
    if (!opening) {
      this.afterOpen = null;
      if (!reuse) this.update({ notice: "Allow pop-ups for this site, then open the session screen again." });
      return null;
    }
    this.opening = opening;
    return null;
  }

  open = () => {
    const screenWindow = this.ensureWindow();
    if (screenWindow) screenWindow.focus();
    else this.opening?.focus();
  };

  private clear() {
    this.live?.release();
    for (const player of Object.values(this.players)) player.stop();
  }

  close = () => {
    const screenWindow = this.screenWindow;
    this.screenWindow = null;
    this.opening?.cancel();
    this.opening = null;
    this.afterOpen = null;
    this.live?.release("screen");
    this.players.screen.stop();
    screenWindow?.close();
    this.update({ ...waiting, host: null, notice: null });
  };

  shutdown = () => {
    this.close();
    this.clear();
  };

  /** The DM page is unloading (reload or app update): blank the session screen but keep
   * its window, so the next page can take it over without a new window. */
  detach = () => {
    const screenWindow = this.screenWindow;
    this.screenWindow = null;
    this.opening?.cancel();
    this.opening = null;
    this.afterOpen = null;
    this.players.screen.stop();
    screenWindow?.detach();
    this.clear();
  };

  /** Re-attach to a screen window an earlier DM page left open. With
   * `ownOnly`, only a window this tab opened (it answers through `opener`). */
  reconnect = (ownOnly = false, missed?: () => void) => {
    void findSessionScreen().then(found => {
      if (this.screenWindow || this.opening) return;
      if (found && !(ownOnly && found === "named")) this.ensureWindow(undefined, found);
      if (!this.screenWindow && !this.opening) missed?.();
    });
  };

  /** A screen page loaded. If it is this tab's own window coming back from
   * a reload, take it over again. It answers through `opener`, unless that
   * is gone too (both tabs reloaded): then only a tab that has shown the
   * session screen before takes a window found by name. */
  watch = () => watchSessionScreens(() => {
    if (this.screenWindow || this.opening) return;
    if (!this.recall()) return this.reconnect(true);
    this.reconnect(false, () => {
      this.orphan = true;
      this.update({ notice: orphaned });
    });
  });

  /** What the DM last showed, to bring back after a reload. */
  recall = (): Remembered | null => recall(this.scope);

  /** Nothing (more) to bring back: the screen stays as it is. */
  settle = () => { if (this.state.resumed) this.update({ resumed: false }); };

  hide = () => {
    if (!this.screenWindow || !document.hidden) return;
    // The audience can keep following the public roster while the DM tab
    // is in the background. Pagehide, freeze and sign-out still close it.
    if (this.state.scene === "battle" && this.screenWindow.available() && !this.screenWindow.host.ownerDocument.hidden) return;
    // Focusing the popup may hide its opener. Public Hunter appearances
    // and the join code can stay up even if the workshop tab is suspended.
    const presented = this.screenWindow.host.firstElementChild;
    if (this.state.scene === "ready" && (!presented || presented.classList.contains("table-ready"))) {
      this.players.screen.stop();
      return;
    }
    // Clear synchronously even if the browser immediately freezes React.
    this.screenWindow.host.hidden = true;
    this.live?.release("screen");
    this.players.screen.stop();
    this.update({ ...waiting, notice: hidden });
  };

  stop = (channel: CueChannel) => {
    this.live?.stop(channel);
    this.players[channel].stop();
    if (channel === "screen") {
      this.update({ ...waiting, notice: null });
      remember(this.scope, { scene: "ready" });
    }
    this.permission();
  };

  ready = () => this.stop("screen");

  stopAudio = () => this.stop("music");

  /** The video on the session screen has sound, so it is the audio. */
  get videoSound() {
    const { kind, sound } = this.players.screen.snapshot();
    return kind === "video" && sound === true;
  }

  show = (scene: "battle" | "handout" | "shop", text = "", source = "", offers?: Offer[]) => {
    const content = text.trim();
    if (scene === "handout" && (!content || content.length > handoutLimit)) {
      this.update({ notice: "Use between 1 and 50,000 characters for a handout." });
      return false;
    }
    const retry = () => { this.show(scene, text, source, offers); };
    const host = scene === "handout" ? this.target(retry) : this.ensureWindow(retry)?.host;
    if (!host) return !!this.opening;
    if (scene === "handout") this.live?.handout(content);
    else this.live?.stop("screen");
    this.players.screen.stop();
    if (this.screenWindow) this.screenWindow.host.hidden = false;
    this.update({ ...waiting, scene, source, offers, text: content, notice: null });
    remember(this.scope, scene === "battle" ? { scene, source } : scene === "handout" ? { scene, text: content }
      : { scene, offers: offers ?? [] });
    this.permission();
    return true;
  };

  cue = (media: CampaignMedia, channel: CueChannel) => {
    if (channel === "screen" ? media.kind !== "image" && media.kind !== "video" : media.kind !== "audio") {
      this.update({ notice: "Choose an image or video for the session screen, or a sound file for Audio." });
      return;
    }
    if (channel === "music" && this.videoSound) {
      this.update({ notice: "The video’s sound is playing. Clear the session screen to play audio." });
      return;
    }
    const host = channel === "screen" ? this.target(() => this.cue(media, channel)) : this.receiver;
    if (!host) return;
    const live = this.live;
    live?.release(channel);
    const scene = media.kind;
    if (scene === "image" || scene === "video") {
      if (this.screenWindow) this.screenWindow.host.hidden = false;
      // Leave the artwork visible until the first new frame is ready.
      this.update({ ...waiting, notice: null });
    } else {
      this.update({ notice: null });
    }
    const player = this.players[channel];
    void player.cue(this.scope, media, host, delivered => {
      if (delivered && (scene === "image" || scene === "video")) {
        this.update({ ...waiting, scene });
        remember(this.scope, { scene: "media", id: media.id });
      }
      if (delivered && live === this.live) live?.present(channel, media, player);
    });
    this.permission();
  };

  missing = (message: string) => this.update({ notice: message });

  countPages = (pages: number) => {
    if (this.state.scene === "handout" && this.state.pages !== pages) {
      this.update({ pages, page: Math.min(this.state.page, pages - 1) });
    }
  };

  turn = (delta: number) => {
    this.update({ page: Math.min(this.state.pages - 1, Math.max(0, this.state.page + delta)) });
  };
}
