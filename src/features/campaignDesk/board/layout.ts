export interface Rect { left:number; top:number; width:number; height:number }
export function layout(ids:string[], selected:string[], width:number, height:number) {
  const rects = new Map<string, Rect>();
  function pack(list:string[], x:number, y:number, w:number, h:number) {
    if (!list.length) return;
    const columns = Math.max(1, Math.min(list.length, Math.round(Math.sqrt(list.length * w / Math.max(h,1) / 1.1))));
    const rows = Math.ceil(list.length / columns);
    list.forEach((id,i) => {
      const row = Math.floor(i / columns);
      const cells = Math.min(columns, list.length - row * columns);
      rects.set(id, {left:x+w*(i%columns)/cells, top:y+row*h/rows, width:w/cells, height:h/rows});
    });
  }
  const big = ids.filter(id => selected.includes(id));
  const small = ids.filter(id => !selected.includes(id));
  if (!big.length || !small.length) pack(ids,0,0,width,height);
  else if (width >= height) {
    pack(big,0,0,width*.74,height);
    pack(small,width*.74,0,width*.26,height);
  } else {
    pack(big,0,0,width,height*.7);
    pack(small,0,height*.7,width,height*.3);
  }
  return rects;
}
