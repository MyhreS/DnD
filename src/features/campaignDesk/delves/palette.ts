import type { Plan } from "./model";
import type { XY } from "./vector";
import { customObject, transformObject } from "./blueprints";

export type Swatch = {
  name: string;
  group: string;
  image: number;
  width: number;
  aspect: number;
};
export type PropChoice = Swatch & { src: string };
export function catalogue(plans: Plan[]) {
  const unique = new Map<string, PropChoice>();
  for (const p of plans) {
    const d = p.drawing;
    if (!d) continue;
    for (const item of d.palette ?? []) {
      const src = d.images[item.image];
      if (src && !unique.has(src)) unique.set(src, { ...item, src });
    }
  }
  for (const p of plans) {
    const d = p.drawing;
    if (!d) continue;
    for (const o of d.objects) {
      if (/^compass\b/i.test(o.name)) continue;
      const src = d.images[o.image];
      if (!src || unique.has(src) || !o.width) continue;
      const [a, b, c, h] = o.matrix;
      const w = o.width * Math.hypot(a, b),
        height = o.height * Math.hypot(c, h);
      if (!w || !height) continue;
      unique.set(src, {
        name: o.name,
        group: p.name,
        image: o.image,
        src,
        width: Math.min(6, w),
        aspect: height / w,
      });
    }
  }
  return [...unique.values()];
}
export function placeProp(p: Plan, item: PropChoice, at: XY) {
  const d = p.drawing!;
  const images = d.images.slice();
  let image = images.indexOf(item.src);
  if (image < 0) image = images.push(item.src) - 1;
  const obj = transformObject(
    customObject(image, item.name, at, item.aspect),
    0,
    0,
    item.width,
    0,
  );
  return { ...p, drawing: { ...d, images, objects: [...d.objects, obj] } };
}
