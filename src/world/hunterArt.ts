import { CLASSES } from "@/data/classes";

export function hunterArt(id: string) {
  return CLASSES.some((c) => c.id === id) ? "/world/" + id + ".webp" : undefined;
}

export function hunterAtlas(id: string) {
  return hunterArt(id) ? "/world/hunters/" + id + ".webp" : undefined;
}
