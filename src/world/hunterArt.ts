import appearances from "./appearances.json";

export const hunterLooks = appearances;
// The full catalogue remains available to asset tooling. Only field outfits
// are offered to players. Reuse Shade's turnaround for the Warden cape.
const field = new Set(["wayfinder","scout","brute","deepcaller","tidereader","stalker","rook","crimson","gravehand","bloodbound"]);
const watch = {...appearances.find(a=>a.id==="stalker")!, id:"stalker-watch", name:"Night Watch", classId:"warden"};
export const wardrobe = [...appearances.filter(a=>field.has(a.id)),watch];
const retired = new Map(Object.entries({
  warden:watch.id,bellknight:watch.id,ironwright:"brute",
  stormbinder:"tidereader",cinder:"deepcaller",moonveil:"tidereader",
  mothwitch:"deepcaller",frostthorn:"tidereader",bonecaller:"deepcaller",
  palesaint:"bloodbound",greyfang:"gravehand",redtusk:"crimson"
}));

export function resolveFigure(id:string){
  const base=id.replace(/-watch$/, "");
  if(id===watch.id)return id;
  return retired.get(base) ?? (field.has(base)?base:undefined);
}
export function baseFigure(id:string){
  return id.replace(/-watch$/, "");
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
  const selected=appearanceId && resolveFigure(appearanceId);
  return wardrobe.find(look=>look.id===selected)
    ?? wardrobe.find(look=>look.classId===classId);
}

export function hunterArt(id?:string){
  const selected=id && resolveFigure(id);
  return selected ? "/world/"+baseFigure(selected)+".webp" : undefined;
}

export function hunterAtlas(id:string){
  const selected=resolveFigure(id);
  return selected ? "/world/hunters/"+baseFigure(selected)+".webp" : undefined;
}
