import { fittings } from "./fittings";

// Measurements in the full-resolution costume sheets. The three poses
// share a vertical axis, but the profile and rear are individually fitted.
export type Costume = {
  pattern?: string;
  headRadius?: number;
  handY?: number;
  handZ?: number;
  belt?: number;
  shoeOffset?: number;
  face: number;
  side: number;
  back: number;
  floor: number;
  hair: number;
  jaw: number;
  shoulder: number;
  elbow: number;
  wrist: number;
  waist: number;
  hip: number;
  knee: number;
  ankle: number;
  sole: number;
  hem: number;
  span: number;
  dye: number;
  depth: number;
  train: number;
};

const costumes: Record<string, Costume> = {
  ...fittings,
  warden: {
    face: 293,
    side: 777,
    back: 1268,
    floor: 995,
    hair: 5,
    jaw: 158,
    shoulder: 117,
    elbow: 149,
    wrist: 154,
    waist: 82,
    hip: 51,
    knee: 88,
    ankle: 107,
    sole: 40,
    hem: 969,
    span: 277,
    dye: 0x222026,
    depth: 80,
    train: 192,
  },
  scout: {
    face: 347,
    side: 780,
    back: 1219,
    floor: 999,
    hair: 29,
    jaw: 151,
    shoulder: 99,
    elbow: 119,
    wrist: 148,
    waist: 67,
    hip: 42,
    knee: 58,
    ankle: 76,
    sole: 31,
    hem: 865,
    span: 200,
    dye: 0x3c3029,
    depth: 71,
    train: 127,
  },
  brute: {
    face: 294,
    side: 780,
    back: 1272,
    floor: 989,
    hair: 5,
    jaw: 161,
    shoulder: 155,
    elbow: 192,
    wrist: 207,
    waist: 109,
    hip: 63,
    knee: 108,
    ankle: 132,
    sole: 47,
    hem: 835,
    span: 247,
    dye: 0x292527,
    depth: 108,
    train: 171,
  },
  deepcaller: {
    face: 317,
    side: 789,
    back: 1247,
    floor: 995,
    hair: 8,
    jaw: 151,
    shoulder: 112,
    elbow: 146,
    wrist: 171,
    waist: 80,
    hip: 50,
    knee: 87,
    ankle: 108,
    sole: 37,
    hem: 955,
    span: 231,
    dye: 0x1f2535,
    depth: 82,
    train: 156,
  },
  stalker: {
    face: 322,
    side: 770,
    back: 1220,
    floor: 996,
    hair: 6,
    jaw: 166,
    shoulder: 104,
    elbow: 131,
    wrist: 140,
    waist: 73,
    hip: 48,
    knee: 73,
    ankle: 88,
    sole: 36,
    hem: 900,
    span: 192,
    dye: 0x202026,
    depth: 72,
    train: 126,
  },
  bloodbound: {
    face: 339,
    side: 765,
    back: 1212,
    floor: 1000,
    hair: 4,
    jaw: 128,
    shoulder: 99,
    elbow: 119,
    wrist: 145,
    waist: 68,
    hip: 42,
    knee: 54,
    ankle: 65,
    sole: 29,
    hem: 935,
    span: 228,
    dye: 0x521822,
    depth: 69,
    train: 174,
  },
};

export function costume(id: string) {
  return costumes[id] ?? costumes.warden;
}
