// What a hunter is carrying against the Carried Weight Conditions table, in
// this hunter's own pounds — the Pack, the Hunter page and the Load breakdown
// all read it, so the limits they show cannot disagree.
import { withClassAbilityBonuses, wornArmorWeight } from "@/lib/character";
import { carryBands, carryCondition, coinWeight, resolvePack, resolveStorage, totalCarriedWeight, totalWeight, type CarryBand } from "@/lib/inventory";
import type { HunterCard } from "@/types";

export interface CarryLoad {
  /** Strength score with class bonuses — the score the table multiplies. */
  str: number;
  weight: number;
  condition: ReturnType<typeof carryCondition>;
  bands: CarryBand[];
  /** Strength × 15: past this you are Over Capacity. */
  capacity: number;
  parts: { pack: number; armor: number; storage: number; coins: number };
}

const round = (value: number) => Math.round(value * 10) / 10;

export function carryLoad(stored: HunterCard): CarryLoad {
  const card = withClassAbilityBonuses(stored);
  const str = card.abilities?.str ?? 10;
  const weight = totalCarriedWeight(card);
  const bands = carryBands(str);
  return {
    str,
    weight,
    condition: carryCondition(str, weight),
    bands,
    capacity: bands[bands.length - 1].maxLb,
    parts: {
      pack: round(totalWeight(resolvePack(card))),
      armor: round(wornArmorWeight(card)),
      storage: round(resolveStorage(card).reduce((sum, entry) => sum + entry.weightLb, 0)),
      coins: coinWeight(card),
    },
  };
}

/** "Normal (up to 60 lb)", "Over Capacity (over 180 lb)". */
export function loadHeadline(load: CarryLoad): string {
  return load.condition.maxLb == null
    ? `${load.condition.label} (over ${load.capacity} lb)`
    : `${load.condition.label} (up to ${load.condition.maxLb} lb)`;
}

/** "Carrying 34 lb · Normal (up to 40 lb)". */
export function loadSentence(load: CarryLoad): string {
  return `Carrying ${load.weight} lb · ${loadHeadline(load)}`;
}

/** Where the load sits on a scale of four equal bands (0–100): each band
 * fills its own quarter, so the light bands stay readable on a phone. */
export function loadPosition(load: Pick<CarryLoad, "weight" | "bands">): number {
  const share = 100 / load.bands.length;
  let floor = 0;
  for (const [index, band] of load.bands.entries()) {
    if (load.weight <= band.maxLb) {
      const span = band.maxLb - floor;
      return index * share + (span > 0 ? Math.max(0, load.weight - floor) / span : 1) * share;
    }
    floor = band.maxLb;
  }
  return 100;
}

/** Short names for the scale's labels. */
export const BAND_SHORT: Record<string, string> = {
  Featherweight: "Feather",
  Normal: "Normal",
  Encumbered: "Encumbered",
  "Heavily Encumbered": "Heavy",
};

/** How much more fits before the next, worse band — "10 lb of room before
 * Encumbered" — or how far over capacity the hunter already is. */
export function loadHeadroom(load: Pick<CarryLoad, "weight" | "condition" | "bands" | "capacity">): { lb: number; next: string; band?: CarryBand } {
  const index = load.bands.findIndex((band) => band.label === load.condition.label);
  if (index < 0) return { lb: round(load.weight - load.capacity), next: "Over Capacity" };
  const next = load.bands[index + 1];
  return { lb: round(load.bands[index].maxLb - load.weight), next: next?.label ?? "Over Capacity", band: next };
}

/** "10 lb of room before Encumbered (−10 ft speed · …)". */
export function headroomSentence(load: CarryLoad): string {
  const room = loadHeadroom(load);
  if (load.condition.maxLb == null) return `${room.lb} lb over capacity: drop something to carry normally.`;
  const effect = room.band ? room.band.effect : "can't carry it normally";
  return `${room.lb} lb of room before ${room.next} (${effect}).`;
}

/** Picking up `addLb` more: where it would put the hunter, and whether that
 * crosses into another band. */
export function loadAfter(load: Pick<CarryLoad, "weight" | "str" | "condition">, addLb: number): { weight: number; label: string; changes: boolean; worse: boolean } {
  const weight = round(load.weight + addLb);
  const after = carryCondition(load.str, weight);
  const order = ["Featherweight", "Normal", "Encumbered", "Heavily Encumbered", "Over Capacity"];
  return { weight, label: after.label, changes: after.label !== load.condition.label, worse: order.indexOf(after.label) > order.indexOf(load.condition.label) };
}
