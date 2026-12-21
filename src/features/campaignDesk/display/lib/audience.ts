/** Receiving devices for the next explicit media or handout action. */
export function audienceFor(screenOpen: boolean, live: boolean) {
  if (live) return screenOpen ? "Session screen + live hunters" : "Live hunters";
  return screenOpen ? "Session screen only" : "Opens session screen";
}

/** Shown in place of the audience while a video's sound is the audio. */
export const soundFromVideo = "Sound from video";

export interface MediaAudience {
  screen: string;
  audio: string;
}

export function mediaAudience(screenOpen: boolean, live: boolean, videoSound = false): MediaAudience {
  const audio = videoSound ? soundFromVideo : live ? "Desk + live hunters" : "Desk only";
  return { screen: audienceFor(screenOpen, live), audio };
}
