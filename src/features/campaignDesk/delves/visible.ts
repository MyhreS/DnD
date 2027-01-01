import { roomKey } from "./partitions";
import { blockedBy } from "./fixtures";
import { occupied } from "./tokens";
import { blinded, distance, reach, perceived } from "./senses";
import { passable } from "./doors";
import { obstructed } from "./obstruction";
import { axis, crossingEdges } from "./vector";
import type { Piece } from "./model";
import { beam, key, lights, point, type Plan, type Point } from "./model";
export function edges(p: Plan, closed = true) {
  const block = new Set<string>();
  if (p.drawing) {
    for (const layer of p.drawing.layers) {
      for (const line of layer.lines)
        for (let i = 1; i < line.length; i++)
          crossingEdges(block, line[i - 1], line[i]);
    }
    p.drawing.leaves.forEach((poly, i) => {
      if (closed && passable(p.doors[i]?.[3])) return;
      const { start, end } = axis(poly);
      crossingEdges(block, start, end);
    });
    return block;
  }
  for (const [x, y, h, state] of p.doors) {
    if (closed && passable(state)) continue;
    for (let i = -1; i < 1; i++)
      block.add(
        h
          ? "h" + (Math.round(x) + i) + "," + Math.round(y)
          : "v" + Math.round(x) + "," + (Math.round(y) + i),
      );
  }
  return block;
}
function clear(a: Point, b: Point, p: Plan, walls: Set<string>) {
  if (blockedBy(p, a, b, "opaque")) return false;
  if (p.drawing) return !obstructed(p, a, b);
  const n = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) * 2;
  let x = a.x,
    y = a.y;
  for (let i = 1; i <= n; i++) {
    const u = Math.round(a.x + ((b.x - a.x) * i) / n),
      v = Math.round(a.y + ((b.y - a.y) * i) / n);
    if (!p.floor[u + "," + v] || !p.floor[x + "," + v] || !p.floor[u + "," + y])
      return false;
    if (
      x !== u &&
      [v, y].some((j) => walls.has("v" + Math.max(x, u) + "," + j))
    )
      return false;
    if (
      y !== v &&
      [x, u].some((j) => walls.has("h" + j + "," + Math.max(y, v)))
    )
      return false;
    x = u;
    y = v;
  }
  return true;
}
export function propLights(p:Plan){
 const result:Piece[]=[];
 for(const [i,o] of (p.drawing?.objects??[]).entries()){
  const l=o.emission;
  if(!l||l.off||!(l.intensity>0)||!(l.radius>0))continue;
  const fixture=o.fixtureId?p.fixtures?.find(f=>f.id===o.fixtureId):undefined;
  if(o.fixtureId?(!fixture||fixture.hidden||fixture.destroyed):!o.public)continue;
  const [a,b,c,d,tx,ty]=o.matrix;
  const x=tx+(a*o.width+c*o.height)/2, y=ty+(b*o.width+d*o.height)/2;
  result.push({id:"art:"+i,name:o.name,kind:"light",x:x-.5,y:y-.5,
   angle:l.angle+Math.atan2(b,a)*180/Math.PI,range:Math.min(240,l.radius),
   light:"Fixed",fuel:0,condition:"",fatigue:0,tint:l.tint,intensity:l.intensity,emission:l});
 }
 return result;
}
export function observers(p: Plan) {
  const masked = new Set(p.concealed);
  const hunters = p.pieces.filter(
    (t) =>
      t.kind === "hunter" &&
      !t.hidden &&
      !masked.has(key(t)) &&
      p.floor[key(t)],
  );
  const viewers = hunters.filter((t) => !p.viewer || t.id === p.viewer);
  const seen = new Set(p.seen.filter((s) => !masked.has(s))),
    here = new Set(hunters.map((t) => roomKey(p, key(t))));
  const sources = p.pieces.filter(
    (t) =>
      !t.hidden &&
      t.light !== "Unlit" &&
      Object.hasOwn(lights, t.light) &&
      !masked.has(key(t)) &&
      (p.dynamic || seen.has(key(t))) &&
      (p.away === "show" || here.has(roomKey(p, key(t)))),
  );
  for (const site of [
    ...(p.sites ?? []),
    ...(p.fixtures ?? []).filter((o) => o.light && !o.hidden && !o.destroyed),
  ]) {
    const x = Math.floor(site.x),
      y = Math.floor(site.y);
    if (
      site.light &&
      !masked.has(x + "," + y) &&
      (p.dynamic || seen.has(x + "," + y)) &&
      (p.away === "show" || here.has(roomKey(p, x + "," + y)))
    )
      sources.push({
        id: "fixture",
        kind: "light",
        x,
        y,
        name: "Light",
        range: site.light,
        light: "Fixed",
        condition: "",
        angle: 0,
        fatigue: 0,
        fuel: 0,
      });
  }
  for(const source of propLights(p)){
   const cell=Math.floor(source.x+.5)+","+Math.floor(source.y+.5);
   if(!masked.has(cell)&&(p.dynamic||seen.has(cell))&&(p.away==="show"||here.has(roomKey(p,cell))))sources.push(source);
  }
  return { hunters, viewers, seen, here, sources, masked };
}
export function projection(p: Plan) {
  const { viewers, seen, here, sources, masked } = observers(p);
  const walls = edges(p),
    cells = new Map<string, number>();
  const limit = Math.max(5, Math.min(240, p.sightFeet ?? 60));
  for (const s of p.dynamic ? Object.keys(p.floor) : seen) {
    if (masked.has(s)) continue;
    if (!p.floor[s]) continue;
    const b = point(s);
    if (!here.has(roomKey(p, s)) && p.away !== "show") {
      if (p.away === "black" && seen.has(s)) cells.set(s, 0);
      continue;
    }
    const nearby = p.dynamic
      ? viewers.filter(
          (h) =>
            reach(h, limit) > 0 &&
            distance(h, b) <= reach(h, limit) &&
            clear(h, b, p, walls),
        )
      : [];
    if (p.dynamic && !nearby.length) {
      if (seen.has(s)) cells.set(s, p.dark ? 0 : -1);
      continue;
    }
    let level = p.dark ? 0 : 1;
    for (const a of sources) {
      const [bright, outer] = lights[a.light];
      if (beam(a, b, outer || a.range) && clear(a, b, p, walls))
        level = Math.max(
          level,
          a.emission ? (beam(a,b,a.emission.bright)?3:2) :
          (a.light === "Fixed" || bright > 0) &&
            beam(a, b, a.light === "Fixed" ? a.range : bright)
            ? 3
            : 2,
        );
    }
    if (p.dynamic) {
      const grades = nearby.map((h) =>
        perceived(h, distance(h, b), level, limit),
      );
      level = [5, 3, 2, 1, 4, 6].find((v) => grades.includes(v)) ?? 0;
    }
    if (level || seen.has(s) || viewers.some((h) => key(h) === s))
      cells.set(s, level);
  }
  return cells;
}
export function shown(p: Plan, cells: Map<string, number>) {
  const { viewers } = observers(p);
  const walls = edges(p);
  return p.pieces.filter(
    (t) =>
      !t.hidden &&
      (!(t.invisible || /\binvisible\b/i.test(t.condition)) ||
        viewers.some((h) => {
          const feet = distance(h, t);
          return (
            (((h.truesight ?? 0) > 0 && !blinded(h) && feet <= h.truesight!) ||
              ((h.blindsight ?? 0) > 0 && feet <= h.blindsight!)) &&
            clear(h, t, p, walls)
          );
        })) &&
      t.kind !== "light" &&
      (occupied(t).some((cell) => (cells.get(key(cell)) ?? 0) > 0) ||
        (t.kind === "hunter" &&
          cells.has(key(t)) &&
          (!p.dynamic || !p.viewer || p.viewer === t.id))),
  );
}

// Only write new discoveries after an intentional GM edit. Rendering never writes.
export function rememberSight(p: Plan): Plan {
  if (!p.dynamic) return p;
  const seen = new Set(p.seen);
  for (const [s, level] of projection(p)) if (level > 0) seen.add(s);
  return seen.size === p.seen.length ? p : { ...p, seen: [...seen] };
}
