export type Point = { x: number; y: number };
export type Piece = Point & {
  id: string;
  name: string;
  kind: "hunter" | "enemy" | "light" | "sphere" | "cone" | "line";
  look?: string;
  image?: string;
  light: string;
  fuel: number;
  angle: number;
  range: number;
  fatigue: number;
  condition: string;
  hidden?: boolean;
};
export type Door = [number, number, boolean, "open" | "closed" | "locked" | "secret"];
export type Plan = {
  name: string;
  floor: Record<string, string>;
  labels: [number, number, string][];
  doors: Door[];
  stairs: string[];
  seen: string[];
  pieces: Piece[];
  dark: boolean;
  away: string;
  history: string[];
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
export function blank(name: string): Plan {
  const floor: Plan["floor"] = {};
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 36; x++) floor[x + "," + y] = String(1 + Math.floor(x / 6) + 6 * Math.floor(y / 6));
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
export function step(p: Plan, rest: boolean, die = () => 1 + Math.floor(Math.random() * 6)) {
  const count = p.history.length + 1,
    log = [rest ? "✓ Rest" : "Explore"];
  const missed = count % 6 === 0 && !rest && !p.history.slice(-5).some((s) => s.startsWith("✓"));
  if (missed) log.push("No rest · +1 exhaustion");
  for (const [label, interval, target] of [
    ["Encounter", p.random, p.chance],
    ["Wandering", p.wander, p.odds],
  ] as const) {
    if (interval && count % interval === 0) {
      const roll = die();
      log.push(label + " " + roll + (roll >= target ? " · triggered" : " · clear"));
    }
  }
  const pieces = p.pieces.map((t) => {
    const fatigue = t.kind === "hunter" ? Math.max(0, t.fatigue + (missed ? 1 : rest ? -1 : 0)) : t.fatigue;
    if (t.fuel === 1) log.push(t.name + " · light out");
    return { ...t, fatigue, fuel: Math.max(0, t.fuel - 1), light: t.fuel === 1 ? "Unlit" : t.light };
  });
  return { ...p, history: [...p.history, log.join(" / ")], pieces };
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
  if (a.kind === "line") return forward >= 0 && Math.abs(dx * Math.sin(theta) - dy * Math.cos(theta)) < 0.5;
  return !(a.light === "Bullseye" || a.kind === "cone") || forward >= d * Math.cos(Math.atan(0.5));
}
