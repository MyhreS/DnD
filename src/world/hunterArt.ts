import appearances from "./appearances.json";

export const hunterLooks = appearances;

// The first look in each class is its default. Old sheets therefore need
// no write. Only known IDs can become asset paths.
export function hunterLook(classId?: string, appearanceId?: string | null) {
  return hunterLooks.find(look => look.id === appearanceId)
    ?? hunterLooks.find(look => look.classId === classId);
}

export function hunterArt(id?: string) {
  return hunterLooks.some(look => look.id === id) ? "/world/" + id + ".webp" : undefined;
}

export function hunterAtlas(id: string) {
  return hunterArt(id) ? "/world/hunters/" + id + ".webp" : undefined;
}
