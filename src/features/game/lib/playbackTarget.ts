import type { MediaCue } from "@/api/tablePresentation";
import type { CueChannel } from "@/features/campaignDesk/types";

// WebKit can render an empty surface when seeking to the exact duration.
export const finalFrame = (duration: number) => Math.max(0, duration - .08);

/** A new listener catches up with music and films. Short effects still play
 * once if the download took longer than the effect itself. */
export function playbackTarget(
  cue: Pick<MediaCue, "playing" | "loop" | "position"> & { stamp: number },
  channel: CueChannel, duration: number, now: number, first: boolean,
) {
  const elapsed = cue.playing ? Math.max(0, now - cue.stamp) / 1000 : 0;
  const catchUp = first && channel === "effect" && !cue.loop && elapsed < 6;
  const position = Math.max(0, cue.position) + (catchUp ? 0 : elapsed);
  if (!Number.isFinite(duration) || duration <= 0) return { position: 0, finished: false };
  if (cue.loop) return { position: position % duration, finished: false };
  const finished = position >= duration;
  const end = channel === "screen" ? finalFrame(duration) : duration;
  return { position: Math.min(position, end), finished };
}
