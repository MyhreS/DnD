/** Receiving devices for the next explicit media or handout action. */
export function audienceFor(tv: boolean, live: boolean) {
  if (live) return tv ? "TV + live hunters" : "Live hunters";
  return tv ? "TV only" : "Opens TV";
}
