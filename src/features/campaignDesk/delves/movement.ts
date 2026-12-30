import type { Piece } from "./model";

export function walkSpeed(raw?: string) {
  const match = raw
    ?.trim()
    .match(
      /^(?:(?:walk(?:ing)?|land|speed)\s*:?\s*)?(\d+)(?:\s*(?:ft\.?|feet))?(?=$|[\s,;/·])/i,
    );
  return match ? Number(match[1]) : undefined;
}
export const modes = ["Walk", "Climb", "Swim", "Fly"] as const;
type Mode = (typeof modes)[number];
export function modeSpeed(mode: Mode, raw?: string) {
  if (mode === "Walk") return walkSpeed(raw);
  const names = {
    Climb: "climb(?:ing)?",
    Swim: "swim(?:ming)?",
    Fly: "fly(?:ing)?|flight",
  };
  const match = raw?.match(
    new RegExp(
      String.raw`\b(?:${names[mode]})\b(?:\s+speed)?\s*:?\s*(\d+)(?:\s*(?:ft\.?|feet))?(?=$|[\s,;/·()])`,
      "i",
    ),
  );
  return match ? Number(match[1]) : undefined;
}
export function overrideFeet(t: Piece) {
  const mode = t.travelMode ?? "Walk";
  return mode === "Walk" ? t.walkFeet : t.specialFeet?.[mode];
}
export function setFeet(t: Piece, value: number | undefined): Piece {
  const mode = t.travelMode ?? "Walk";
  if (mode === "Walk") return { ...t, walkFeet: value };
  const specialFeet = { ...t.specialFeet };
  if (value === undefined) delete specialFeet[mode];
  else specialFeet[mode] = value;
  return { ...t, specialFeet };
}

export function spent(t: Piece, round: string) {
  const m = t.movement;
  return round && m?.round === round && m.token === t.id ? m.feet : 0;
}
export function charge(
  pieces: Piece[],
  ids: string[],
  round: string,
  feet: number | Map<string, number>,
  direction = 1,
) {
  if (!round || !feet) return pieces;
  return pieces.map((t) =>
    ids.includes(t.id) && (t.kind === "enemy" || t.kind === "hunter")
      ? {
          ...t,
          movement: {
            round,
            token: t.id,
            feet: Math.max(
              0,
              spent(t, round) +
                direction *
                  (typeof feet === "number" ? feet : (feet.get(t.id) ?? 0)),
            ),
          },
        }
      : t,
  );
}
export function budget(
  t: Piece,
  round: string,
  planned: number,
  source?: string,
) {
  const limit =
    overrideFeet(t) ?? modeSpeed(t.travelMode ?? "Walk", t.speed || source);
  const used = spent(t, round);
  const remaining = limit === undefined ? undefined : limit - used - planned;
  const fmt = (v: number) => Number(v.toFixed(1));
  const text =
    remaining === undefined
      ? (round ? fmt(used) + " ft. used · " : "") + "speed unset"
      : remaining < -0.00001
        ? fmt(-remaining) + " ft. over"
        : fmt(Math.max(0, remaining)) + " ft. left";
  return { remaining, text };
}
