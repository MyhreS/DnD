// Pure helpers for joining the end of a loop to its beginning.

/** Loops shorter than this rely on the sample-accurate native loop alone. */
const SHORT_LOOP = 2;
const MAX_CROSSFADE = 3;
// Encoder priming and padding is well under this. Longer quiet is intended.
const MAX_TRIM = 0.2;
const QUIET = 10 ** (-60 / 20);

/** Length of the equal-power crossfade at the seam, in seconds. */
export function crossfadeFor(length: number) {
  if (!Number.isFinite(length) || length < SHORT_LOOP) return 0;
  return Math.min(MAX_CROSSFADE, length * .1);
}

/** Trim near-silent decoder padding from both ends of a decoded file. */
export function loopBounds(channels: ArrayLike<number>[], sampleRate: number) {
  const frames = channels[0]?.length ?? 0;
  const cap = Math.floor(MAX_TRIM * sampleRate);
  const loud = (i: number) => channels.some(data => Math.abs(data[i]) > QUIET);
  let first = 0;
  while (first < Math.min(cap, frames) && !loud(first)) first++;
  // Quiet longer than padding is part of the music: keep it.
  if (!loud(first)) first = 0;
  let last = frames;
  while (last > Math.max(first + 1, frames - cap) && !loud(last - 1)) last--;
  if (!loud(last - 1)) last = frames;
  return { start: first / sampleRate, end: last / sampleRate };
}

const STEPS = 256;
/** Equal-power gain curves: in² + out² = 1 at every point. */
export const fadeInCurve = Float32Array.from({ length: STEPS }, (_, i) => Math.sin(i / (STEPS - 1) * Math.PI / 2));
export const fadeOutCurve = Float32Array.from({ length: STEPS }, (_, i) => Math.cos(i / (STEPS - 1) * Math.PI / 2));

/** Where a natively looping voice is at `time`. */
export function voicePosition(start: number, offset: number, time: number, loopStart: number, loopEnd: number) {
  const position = offset + Math.max(0, time - start);
  if (position < loopEnd || loopEnd <= loopStart) return position;
  return loopStart + (position - loopStart) % (loopEnd - loopStart);
}

/** When the next crossfade should begin for a voice, at least `after`. */
export function nextSeam(start: number, offset: number, after: number, loopStart: number, loopEnd: number, fade: number) {
  const length = loopEnd - loopStart;
  // A voice that began inside the last crossfade wraps natively once.
  let end = start + (loopEnd - offset);
  if (end - fade < start) end += length;
  if (end - fade < after) end += Math.ceil((after - (end - fade)) / length) * length;
  return end - fade;
}
