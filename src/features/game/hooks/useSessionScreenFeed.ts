import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import {
  receiveSessionScreenMedia, watchSessionScreen, type MediaCue, type PresentationFeed,
} from "@/api/sessionScreen";
import type { CueChannel } from "@/features/campaignDesk/types";
import { primeAudio } from "@/lib/audio/context";
import { LoopTrack } from "@/lib/audio/loopTrack";
import { hasSoundtrack } from "@/lib/audio/videoSound";
import { finalFrame, playbackTarget } from "../lib/playbackTarget";

const nothing: PresentationFeed = {};

/** Follow what the DM shows. Without a live game the screen is simply dark. */
export function useSessionScreenFeed(gameId: string | null) {
  const [received, setFeed] = useState<{ gameId: string; feed: PresentationFeed } | null>(null);
  const [lost, setLost] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!gameId) return;
    return watchSessionScreen(gameId, feed => setFeed({ gameId, feed }), () => {
      setFeed(null);
      setLost(true);
    });
  }, [gameId, attempt]);
  const feed = gameId && received?.gameId === gameId ? received.feed : nothing;
  return { feed, ready: !!gameId && received?.gameId === gameId, lost: !!gameId && lost, reconnect: () => { setLost(false); setAttempt(x => x + 1); } };
}
export type SessionScreenFeed = ReturnType<typeof useSessionScreenFeed>;

type Track = MediaCue & { stamp: number };

export function useSessionScreenFile(gameId: string, channel: CueChannel, cue: Track, onSound?: (sound: boolean) => void) {
  const heard = useEffectEvent((sound: boolean) => onSound?.(sound));
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { fileId, nonce, kind, size, contentType } = cue;
  useEffect(() => {
    const abort = new AbortController();
    let local: string | undefined;
    void receiveSessionScreenMedia(gameId, channel, { fileId, nonce, kind, size, contentType }, abort.signal).then(async file => {
      if (abort.signal.aborted) return;
      local = URL.createObjectURL(file);
      if (kind === "image") {
        // A WebP can report dimensions well before its first frame paints.
        // Keep the loading message in place until decoding finishes.
        const photo = new Image();
        photo.src = local;
        await photo.decode();
      }
      if (abort.signal.aborted) return;
      setUrl(local);
      // A film without a soundtrack: the Hunter's sound switch says so.
      if (kind === "video") {
        const sound = await hasSoundtrack(file);
        if (!abort.signal.aborted) heard(sound);
      }
    }).catch(() => { if (!abort.signal.aborted) setFailed(true); });
    return () => {
      abort.abort();
      if (local) URL.revokeObjectURL(local);
    };
  }, [gameId, channel, fileId, nonce, kind, size, contentType, attempt]);
  return {
    url, failed,
    fail: () => setFailed(true),
    retry: () => { setUrl(""); setFailed(false); setAttempt(value => value + 1); },
  };
}

// A track is mounted once per nonce. Volume, a seek and the switch from
// session to combat must not throw away the already decoded file.
export function useSessionScreenPlayback(url: string, cue: Track, channel: CueChannel, hearing: boolean, level = 1) {
  const video = useRef<HTMLVideoElement | null>(null);
  // Sound goes through Web Audio: gapless, crossfaded loops and soft fades.
  const audio = useRef<LoopTrack | null>(null);
  const [broken, setBroken] = useState("");
  const [blocked, setBlocked] = useState<"live" | "late" | null>(null);
  const [attempt, setAttempt] = useState(0);
  const first = useRef(true);
  const receivedLive = useRef(false);
  const lateClip = useRef(false);
  const sound = cue.kind === "audio";
  useLayoutEffect(() => {
    if (!url || !sound) return;
    const track = new LoopTrack(url);
    audio.current = track;
    track.addEventListener("error", () => setBroken(url));
    return () => {
      audio.current = null;
      track.dispose();
    };
  }, [url, sound]);
  useLayoutEffect(() => {
    const player = video.current;
    if (!url || !player) return;
    const hold = () => {
      lateClip.current = false;
      if (Number.isFinite(player.duration)) {
        player.pause();
        player.currentTime = finalFrame(player.duration);
      }
    };
    player.addEventListener("ended", hold);
    return () => {
      player.removeEventListener("ended", hold);
      player.pause();
    };
  }, [url]);

  useLayoutEffect(() => {
    const player = video.current ?? audio.current;
    if (first.current && cue.playing) receivedLive.current = true;
    if (!player || !url) return;
    let disposed = false;
    // In WebKit, seeking a paused video on loadedmetadata can discard its
    // only frame. Wait for the first decoded frame before positioning it.
    const film = channel === "screen";
    const ready = film ? "loadeddata" : "loadedmetadata";
    const sync = () => {
      if (!player.readyState || (film && first.current && player.readyState < 2)) return;
      const target = playbackTarget(cue, channel, player.duration, Date.now(), first.current);
      player.muted = !hearing || cue.muted;
      player.volume = cue.volume / 100 * level;
      player.loop = cue.loop;
      // A short clip can finish on the DM's screen during the download.
      // A waiting hunter still gets one viewing. A later arrival sees a still.
      const shortEnd = film && target.finished && player.duration <= 30;
      if (shortEnd && !first.current && !player.paused) return;
      if (!shortEnd) lateClip.current = false;
      else if (first.current) lateClip.current = receivedLive.current;
      const playing = lateClip.current || (cue.playing && !target.finished);
      const position = lateClip.current ? 0 : target.position;
      if (!playing) player.pause();
      if (Math.abs(position - player.currentTime) > (first.current || !playing ? .01 : .65)) {
        player.currentTime = position;
      }
      first.current = false;
      if (playing && player.paused) {
        void player.play().then(() => {
          if (!disposed) setBlocked(null);
        }).catch(error => {
          if (!disposed && error.name !== "AbortError") setBlocked(lateClip.current ? "late" : "live");
        });
      }
    };
    const visible = () => { if (!document.hidden) sync(); };
    player.addEventListener(ready, sync);
    document.addEventListener("visibilitychange", visible);
    sync();
    return () => {
      disposed = true;
      player.removeEventListener(ready, sync);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [url, cue, channel, hearing, level, attempt]);

  return {
    video, failed: !!url && broken === url, blocked: blocked === "late" || (blocked === "live" && cue.playing),
    play: () => { primeAudio(); setAttempt(value => value + 1); },
  };
}
