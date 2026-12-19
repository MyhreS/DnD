/** Receiving devices for the next explicit media or handout action. */
export function audienceFor(tv: boolean, live: boolean) {
  if (live) return tv ? "Screen + live hunters" : "Live hunters";
  return tv ? "Screen only" : "Opens screen";
}

export interface MediaAudience {
  screen: string;
  audio: string;
}

export function mediaAudience(tv: boolean, live: boolean): MediaAudience {
  return { screen: audienceFor(tv, live), audio: live ? "Desk + live hunters" : "Desk only" };
}
