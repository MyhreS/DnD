import { drawGroup, type Draw, type Table } from "./encounterTables";
import type { Quality } from "./atmosphere";
export type Point = { x: number; y: number };
export type Piece = Point & {
  formationId?: string;
  id: string;
  name: string;
  kind: "hunter" | "enemy" | "light" | "sphere" | "cone" | "line";
  look?: string;
  image?: string;
  pausedLight?: string;
  light: string;
  fuel: number;
  angle: number;
  range: number;
  fatigue: number;
  condition: string;
  hidden?: boolean;
  size?: keyof typeof import("./tokens").sizes;
  squares?: number;
  slot?: number;
  battleLink?: { game: string; encounter: number; row: string };
  enemyId?: string;
  hunterId?: string;
  hp?: number;
  maxHp?: number;
  ac?: number;
  speed?: string;
  walkFeet?: number;
  travelMode?: (typeof import("./movement").modes)[number];
  specialFeet?: Partial<
    Record<Exclude<NonNullable<Piece["travelMode"]>, "Walk">, number>
  >;
  movement?: { round: string; token: string; feet: number };
  initiative?: number;
  cropX?: number;
  cropY?: number;
  cropZoom?: number;
  darkvision?: number;
  blindsight?: number;
  truesight?: number;
  blinded?: boolean;
  invisible?: boolean;
  emission?: import("./vector").Emission;
  tint?: string;
  intensity?: number;
  spread?: number;
};
export type Door = [
  number,
  number,
  boolean,
  (
    | "open"
    | "closed"
    | "locked"
    | "secret"
    | "ordinary"
    | "barricaded"
    | "destroyed"
  ),
  {
    secret?: boolean;
    underlying?: "closed" | "ordinary" | "locked" | "barricaded";
    pick?: number;
    breaking?: number;
    key?: string;
    requirement?: string;
    trap?: {
      name: string;
      notes: string;
      state: "armed" | "triggered" | "disarmed";
    };
    journal?: string;
  }?,
];
export type Plan = {
  simple?: boolean;
  pictures?: string[];
  record?: "map" | "delve";
  archived?: boolean;
  purged?: boolean;
  localClock?: boolean;
  sourceId?: string;
  legacyOf?: string;
  cameraBookmarks?: { name: string; camera: Point & { width: number } }[];
  sounds?: import("./soundCues").SoundPlan;
  passages?: import("./passages").Passage[];
  fixtures?: import("./fixtures").Fixture[];
  atmosphere?: Quality;
  references?: import("./rooms").Room[];
  roomBook?: import("./rooms").Room[];
  working?: import("./blueprints").Blueprint;
  previous?: import("./blueprints").Blueprint;
  sites?: import("./blueprints").Site[];
  drawing?: import("./vector").Drawing;
  name: string;
  floor: Record<string, string>;
  labels: [number, number, string][];
  doors: Door[];
  stairs: string[];
  seen: string[];
  formations?: import("./formations").Formation[];
  reserves?: Record<string, number[]>;
  stars?: string[];
  recent?: string[];
  concealed?: string[];
  dynamic?: boolean;
  simpleLight?: boolean;
  viewer?: string;
  sightFeet?: number;
  pieces: Piece[];
  dark: boolean;
  away: string;
  tables?: Partial<Record<Table, string[]>>;
  draws?: Partial<Record<Table, Draw>>;
  lightOrders?: LightOrder[];
  history: string[];
  stretchUndo?: {
    orders?:LightOrder[];
    paused?:[string,string|null,string|null][];
    at: number;
    draws?: Plan["draws"];
    before: [string, number, string, number, number, string, number][];
  };
  random: number;
  wander: number;
  chance: number;
  odds: number;
  order: boolean;
  tracking: boolean;
};
export const lights: Record<string, [number, number, number]> = {
  Unlit: [0, 0, 0],
  Torch: [20, 40, 6],
  Lamp: [15, 45, 36],
  Bullseye: [60, 120, 24],
  Hooded: [30, 60, 24],
  Lowered: [0, 5, 24],
  Candle: [5, 10, 6],
  Fixed: [0, 0, 0],
};
export type LightOrder={at:number;id:string;action:string};
export function lampAction(t:Piece,action:string):Piece{
 if(action==="Pause")return lights[t.light]?.[2]>0&&t.light!=="Torch"?{...t,pausedLight:t.light,light:"Unlit"}:t;
 if(action==="Resume")return t.pausedLight?{...t,light:t.pausedLight,pausedLight:undefined}:t;
 if(!Object.hasOwn(lights,action))return t;
 return {...t,light:action,pausedLight:undefined,fuel:lights[action][2]};
}
export function burn(t:Piece){
 if(!lights[t.light]?.[2])return t;
 return {...t,fuel:Math.max(0,t.fuel-1),light:lastLight(t)?"Unlit":t.light};
}
export function lightForecast(p:Plan,until:number){
 const out=new Map<number,string[]>(), orders=p.lightOrders??[];
 for(const piece of p.pieces){
  let t=piece;
  if(!lights[t.light]?.[2]&&!orders.some(o=>o.id===t.id))continue;
  for(let at=p.history.length+1;at<=until;at++){
   const event=orders.find(o=>o.at===at&&o.id===t.id);
   if(event)t=lampAction(t,event.action);
   if(lastLight(t))out.set(at,[...(out.get(at)??[]),t.name+" · "+t.light]);
   t=burn(t);
  }
 }
 return out;
}
export function lastLight(t: Piece) {
  return t.fuel === 1 && lights[t.light]?.[2] > 0;
}
export function blank(name: string): Plan {
  const floor: Plan["floor"] = {};
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 36; x++)
      floor[x + "," + y] = String(
        1 + Math.floor(x / 6) + 6 * Math.floor(y / 6),
      );
  return {
    name,
    floor,
    labels: [],
    doors: [],
    stairs: [],
    seen: [],
    pieces: [],
    dark: false,
    away: "show",
    history: [],
    random: 0,
    wander: 3,
    chance: 6,
    odds: 6,
    order: true,
    tracking: true,
  };
}
export function step(
  p: Plan,
  rest: boolean,
  die = () => 1 + Math.floor(Math.random() * 6),
  random = Math.random,
) {
  let draws = p.draws;
  const count = p.history.length + 1,
    log = [rest ? "✓ Rest" : "Explore"];
  const missed =
    count % 6 === 0 &&
    !rest &&
    !p.history.slice(-5).some((s) => s.startsWith("✓"));
  if (missed) log.push("No rest · +1 exhaustion");
  for (const [label, interval, target] of [
    ["Encounter", p.random, p.chance],
    ["Wandering", p.wander, p.odds],
  ] as const) {
    if (interval && count % interval === 0) {
      const roll = die();
      if (roll >= target) {
        const table = label === "Encounter" ? "random" : "wander";
        const draw = drawGroup(p, table, random, count);
        if (draw) {
          draws = { ...draws, [table]: draw };
          log.push(
            label +
              " · " +
              draw.name +
              " (" +
              draw.slot +
              "/" +
              draw.total +
              ")",
          );
        }
      }
      log.push(
        label + " " + roll + (roll >= target ? " · triggered" : " · clear"),
      );
    }
  }
  const orders=p.lightOrders?.filter(o=>o.at===count);
 const pieces=p.pieces.map(original=>{
 const order=orders?.find(o=>o.id===original.id);
 const t=order?lampAction(original,order.action):original;
 if(order)log.push(t.name+" · "+order.action+(t===original?" skipped":""));
    const fatigue =
      t.kind === "hunter"
        ? Math.max(0, t.fatigue + (missed ? 1 : rest ? -1 : 0))
        : t.fatigue;
    if(lastLight(t))log.push(t.name+" · light out");
 return {...burn(t),fatigue};
 });
 return {
 ...p,lightOrders:p.lightOrders?.filter(o=>o.at!==count),
 stretchUndo:{
 orders, paused:p.pieces.flatMap((t,i):[string,string|null,string|null][]=>t.pausedLight===pieces[i].pausedLight?[]:[[t.id,t.pausedLight??null,pieces[i].pausedLight??null]]),
      at: count,
      draws: p.draws,
      before: p.pieces.flatMap(
        (t, i): [string, number, string, number, number, string, number][] => {
          const a = pieces[i];
          return t.fatigue === a.fatigue &&
            t.light === a.light &&
            t.fuel === a.fuel && t.pausedLight===a.pausedLight
            ? []
            : [[t.id, t.fatigue, t.light, t.fuel, a.fatigue, a.light, a.fuel]];
        },
      ),
    },
    ...(draws ? { draws } : {}),
    history: [...p.history, log.join(" / ")],
    pieces,
  };
}
export const key = ({ x, y }: Point) => x + "," + y;
export const point = (s: string) => {
  const [x, y] = s.split(",").map(Number);
  return { x, y };
};
export function beam(a: Piece, b: Point, r: number) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    d = Math.hypot(dx, dy);
  if (d * 5 > r) return false;
  const theta = (a.angle * Math.PI) / 180;
  const forward = dx * Math.cos(theta) + dy * Math.sin(theta);
  if (a.kind === "line")
    return (
      forward >= 0 &&
      Math.abs(dx * Math.sin(theta) - dy * Math.cos(theta)) < 0.5
    );
  return (
    a.emission ? forward >= d*Math.cos(a.emission.spread*Math.PI/360)-1e-7 : !(a.light === "Bullseye" || a.kind === "cone") ||
    forward >=
      d *
        Math.cos(
          a.light === "Bullseye" && a.spread
            ? (a.spread * Math.PI) / 360
            : Math.atan(0.5),
        )
  );
}

export function undoStretch(p: Plan): Partial<Plan> | undefined {
  const u = p.stretchUndo;
  if (
    !u &&
    p.history.at(-1) === "Explore" &&
    !p.pieces.some((t) => lights[t.light]?.[2] > 0)
  )
    return { history: p.history.slice(0, -1), stretchUndo: undefined };
  if (!u || u.at !== p.history.length) return;
  const pieces = p.pieces.map((t) => {
    const old = u.before.find((row) => row[0] === t.id);
    if (!old) return t;
    const [, fatigue, light, fuel, after, lit, left] = old;
    const paused=u.paused?.find(v=>v[0]===t.id);
    return {
      ...t,
      ...(t.fatigue === after ? { fatigue } : {}),
      ...(t.light === lit && t.fuel === left && (!paused||t.pausedLight===(paused[2]??undefined)) ? { light, fuel, ...(paused?{pausedLight:paused[1]??undefined}:{}) } : {}),
    };
  });
  return {
    pieces,
    history: p.history.slice(0, -1),
    lightOrders:[...(u.orders??[]),...(p.lightOrders??[])],
    draws: u.draws,
    stretchUndo: undefined,
  };
}
