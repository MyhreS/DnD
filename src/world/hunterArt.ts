import appearances from "./appearances.json";

export const hunterLooks = appearances;
const tailored=new Set(["warden","scout","brute","stalker","ironwright","rook","wayfinder","tidereader","deepcaller","crimson"]);
export const wardrobe=[...appearances,...appearances.filter(a=>tailored.has(a.id)).map(a=>({
  ...a,id:a.id+"-watch",name:a.name+" · Night watch"
}))];
export function baseFigure(id:string){
  return wardrobe.some(a=>a.id===id)?id.replace(/-watch$/,""):id;
}

// Width limits in multiples of the display area. Allow room for the
// outer pair of arms, and for the eye when its shoulder turns forward.
export function portraitFrame(id: string) {
  id=baseFigure(id);
  if (id === "frostthorn" || id === "bonecaller") return { full: 1.31, detail: 2.46 };
  if (id === "moonveil" || id === "mothwitch") return { full: 1.34, detail: 2.55 };
  if (id === "stormbinder" || id === "cinder") return { full: 1.34, detail: 2.46 };
  if (id === "palesaint") return { full: 1.39, detail: 2.38 };
  if (id === "gravehand") return { full: 1.54, detail: 2.38 };
  return { full: 1.75, detail: 4 };
}

// The first look in each class is its default. Old sheets therefore need
// no write. Only known IDs can become asset paths.
export function hunterLook(classId?: string, appearanceId?: string | null) {
  return wardrobe.find(look => look.id === appearanceId)
    ?? hunterLooks.find(look => look.classId === classId);
}

export function hunterArt(id?: string) {
  return id && wardrobe.some(look => look.id === id) ? "/world/" + baseFigure(id) + ".webp" : undefined;
}

export function hunterAtlas(id: string) {
  return hunterArt(id) ? "/world/hunters/" + baseFigure(id) + ".webp" : undefined;
}
