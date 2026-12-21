// Desk and session-screen sound play through Web Audio (LoopTrack), not an
// <audio> element. Development builds list each page's live tracks on
// window.__loopTracks; the newest one is the track that is playing.
export const tracks = page => page.evaluate(() => window.__loopTracks?.size ?? 0);
export const latest = page => page.evaluateHandle(() => [...(window.__loopTracks ?? [])].at(-1));
export const sound = async (page, read) => (await latest(page)).evaluate(read);
export const audible = page => page.waitForFunction(() => {
  const track = [...(window.__loopTracks ?? [])].at(-1);
  return track && !track.paused && !track.muted && track.currentTime > .05;
});
