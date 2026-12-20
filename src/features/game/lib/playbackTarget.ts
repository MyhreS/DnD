import type { MediaCue } from "@/api/tablePresentation";
import type { CueChannel } from "@/features/campaignDesk/types";

// WebKit can render an empty surface when seeking to the exact duration.
export const finalFrame = (duration: number) => Math.max(0, duration - .08);

/** Catch up to the desk, allowing a short non-looping sound to play once
 * even when the download took longer than the sound itself. */
export function playbackTarget(
  cue: Pick<MediaCue, "playing" | "loop" | "position"> & { stamp: number },
  channel: CueChannel, duration: number, now: number, first: boolean,
) {
  const elapsed = cue.playing ? Math.max(0, now - cue.stamp) / 1000 : 0;
  const catchUp = first && channel !== "screen" && !cue.loop && duration <= 6 && elapsed < 6;
  const position = Math.max(0, cue.position) + (catchUp ? 0 : elapsed);
  if (!Number.isFinite(duration) || duration <= 0) return { position: 0, finished: false };
  if (cue.loop) return { position: position % duration, finished: false };
  const end = channel === "screen" ? finalFrame(duration) : duration;
  // A live download can reach the last displayable frame just before the
  // ended cue arrives. Playing from that still would show only a flash.
  // Keep an explicit pause near the end distinct from finishing the clip.
  const finished = position >= duration || (cue.playing && end > 0 && position >= end);
  return { position: Math.min(position, end), finished };
}
