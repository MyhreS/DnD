// Animation lengths are shared with the controls without loading Three.js.
export const duration = 4.5;
export const stillMs = 3500;

// Each scene owns its own playhead. An explicit choice takes priority, and
// the next idle performance continues from the action the player picked.
export function actionClock() {
  let start: number | null = null, count = 0;
  let index = 0, queued = false;
  return {
    reset(size = count) {
      count = size;
      start = null;
      index = 0;
      queued = false;
    },
    get index() { return index; },
    request(i: number) {
      if (!Number.isInteger(i) || i < 0 || i >= count) return false;
      index = i;
      queued = true;
      return true;
    },
    age(now: number) {
      if (!count) return -1;
      if (queued) {
        start = now;
        queued = false;
      } else start ??= now + 1800;
      const age = (now - start) / 1000;
      if (age > duration) {
        start = now + 16000;
        index = (index + 1) % count;
      }
      return age >= 0 && age <= duration ? age : -1;
    },
  };
}
