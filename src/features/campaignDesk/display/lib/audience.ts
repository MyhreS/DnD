/** Receiving devices for the next explicit media or handout action. */
export function audienceFor(tv: boolean, live: boolean) {
  if (live) return tv ? "Screen + live hunters" : "Live hunters";
  return tv ? "Screen only" : "Opens screen";
}

/** Shown in place of the audience while a video's sound is the audio. */
export const soundFromVideo = "Sound from video";

export interface MediaAudience {
  screen: string;
  audio: string;
}

export function mediaAudience(tv: boolean, live: boolean, videoSound = false): MediaAudience {
  const audio = videoSound ? soundFromVideo : live ? "Desk + live hunters" : "Desk only";
  return { screen: audienceFor(tv, live), audio };
}
