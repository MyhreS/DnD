import type { Costume } from "./costume";

// These turnarounds are 1536 × 1024. Preserve the painted pixels. The axis
// passes through the spine, so a long coattail never shifts the profile.
type Fitting = Costume & Required<Pick<Costume, "pattern" | "headRadius" | "handY" | "handZ" | "belt" | "shoeOffset">>;

export const fittings: Record<string, Fitting> = {
  frostthorn: {
    pattern: "bloodbound", face: 337, side: 744, back: 1201, floor: 1016,
    hair: 63, jaw: 170, headRadius: 43, shoulder: 96, elbow: 111, wrist: 147, handY: 478, handZ: 2,
    waist: 62, belt: 385, hip: 43, knee: 49, ankle: 54, sole: 27, shoeOffset: -16,
    hem: 914, span: 184, depth: 74, train: 177, dye: 0x20384c,
  },
  bonecaller: {
    pattern: "bloodbound", face: 307, side: 750, back: 1221, floor: 1018,
    hair: 66, jaw: 174, headRadius: 42, shoulder: 115, elbow: 143, wrist: 174, handY: 473, handZ: 7,
    waist: 79, belt: 389, hip: 48, knee: 57, ankle: 74, sole: 34, shoeOffset: -17,
    hem: 950, span: 222, depth: 83, train: 180, dye: 0x301533,
  },
  moonveil: {
    pattern: "bloodbound", face: 315, side: 760, back: 1216, floor: 1018,
    hair: 24, jaw: 144, headRadius: 47, shoulder: 91, elbow: 113, wrist: 147, handY: 480, handZ: 30,
    waist: 68, belt: 356, hip: 43, knee: 49, ankle: 58, sole: 26, shoeOffset: -24,
    hem: 964, span: 241, depth: 78, train: 157, dye: 0xc5aa89,
  },
  mothwitch: {
    pattern: "bloodbound", face: 294, side: 743, back: 1242, floor: 1017,
    hair: 64, jaw: 175, headRadius: 44, shoulder: 85, elbow: 106, wrist: 138, handY: 486, handZ: 31,
    waist: 58, belt: 374, hip: 40, knee: 46, ankle: 50, sole: 25, shoeOffset: -15,
    hem: 955, span: 196, depth: 75, train: 194, dye: 0x263124,
  },
  stormbinder: {
    pattern: "bloodbound", face: 307, side: 774, back: 1234, floor: 1021,
    hair: 9, jaw: 131, headRadius: 46, shoulder: 111, elbow: 138, wrist: 171, handY: 459, handZ: 34,
    waist: 78, belt: 361, hip: 49, knee: 70, ankle: 85, sole: 36, shoeOffset: -5,
    hem: 925, span: 220, depth: 78, train: 160, dye: 0x142542,
  },
  cinder: {
    pattern: "bloodbound", face: 307, side: 764, back: 1229, floor: 1017,
    hair: 5, jaw: 124, headRadius: 40, shoulder: 127, elbow: 164, wrist: 199, handY: 442, handZ: 42,
    waist: 96, belt: 364, hip: 61, knee: 89, ankle: 105, sole: 38, shoeOffset: -10,
    hem: 945, span: 196, depth: 99, train: 150, dye: 0x6b1e18,
  },
  wayfinder: {
    pattern: "scout", face: 336, side: 771, back: 1202, floor: 1006,
    hair: 34, jaw: 157, headRadius: 43, shoulder: 101, elbow: 125, wrist: 153, handY: 492, handZ: 36,
    waist: 76, belt: 365, hip: 49, knee: 62, ankle: 73, sole: 33, shoeOffset: -3,
    hem: 887, span: 203, depth: 78, train: 130, dye: 0x413329,
  },
  crimson: {
    pattern: "bloodbound", face: 303, side: 744, back: 1220, floor: 1015,
    hair: 8, jaw: 135, headRadius: 45, shoulder: 115, elbow: 137, wrist: 157, handY: 496, handZ: 22,
    waist: 79, belt: 353, hip: 48, knee: 62, ankle: 72, sole: 35, shoeOffset: -30,
    hem: 951, span: 232, depth: 80, train: 209, dye: 0x541c23,
  },
  gravehand: {
    pattern: "bloodbound", face: 258, side: 718, back: 1251, floor: 1015,
    hair: 6, jaw: 131, headRadius: 49, shoulder: 121, elbow: 137, wrist: 162, handY: 480, handZ: 29,
    waist: 84, belt: 348, hip: 49, knee: 71, ankle: 84, sole: 36, shoeOffset: -5,
    hem: 932, span: 178, depth: 77, train: 182, dye: 0x471c24,
  },
  palesaint: {
    pattern: "bloodbound", face: 270, side: 717, back: 1232, floor: 1018,
    hair: 5, jaw: 121, headRadius: 39, shoulder: 118, elbow: 208, wrist: 259, handY: 496, handZ: -126,
    waist: 67, belt: 352, hip: 39, knee: 48, ankle: 65, sole: 29, shoeOffset: -69,
    hem: 965, span: 167, depth: 73, train: 117, dye: 0x172331,
  },
  greyfang: {
    pattern: "bloodbound", face: 296, side: 748, back: 1228, floor: 1017,
    hair: 15, jaw: 140, headRadius: 50, shoulder: 119, elbow: 137, wrist: 154, handY: 513, handZ: 31,
    waist: 86, belt: 392, hip: 51, knee: 73, ankle: 87, sole: 36, shoeOffset: -16,
    hem: 886, span: 202, depth: 84, train: 184, dye: 0x492428,
  },
  redtusk: {
    pattern: "bloodbound", face: 280, side: 730, back: 1227, floor: 1013,
    hair: 12, jaw: 148, headRadius: 50, shoulder: 129, elbow: 166, wrist: 182, handY: 501, handZ: 19,
    waist: 98, belt: 385, hip: 60, knee: 86, ankle: 98, sole: 43, shoeOffset: -3,
    hem: 905, span: 231, depth: 102, train: 205, dye: 0x542f21,
  },
  bellknight: {
    pattern: "warden", face: 277, side: 735, back: 1218, floor: 1007,
    hair: 10, jaw: 144, headRadius: 48, shoulder: 112, elbow: 139, wrist: 149, handY: 473, handZ: 8,
    waist: 79, belt: 362, hip: 49, knee: 88, ankle: 95, sole: 39, shoeOffset: 3,
    hem: 885, span: 210, depth: 82, train: 174, dye: 0x534635,
  },
  rook: {
    pattern: "stalker", face: 307, side: 761, back: 1217, floor: 1008,
    hair: 9, jaw: 155, headRadius: 55, shoulder: 101, elbow: 122, wrist: 142, handY: 494, handZ: 25,
    waist: 71, belt: 374, hip: 46, knee: 61, ankle: 77, sole: 32, shoeOffset: -1,
    hem: 920, span: 186, depth: 79, train: 143, dye: 0x1e232e,
  },
  tidereader: {
    pattern: "deepcaller", face: 281, side: 727, back: 1225, floor: 1012,
    hair: 10, jaw: 151, headRadius: 47, shoulder: 100, elbow: 118, wrist: 125, handY: 508, handZ: 31,
    waist: 76, belt: 373, hip: 50, knee: 66, ankle: 75, sole: 34, shoeOffset: -15,
    hem: 957, span: 209, depth: 82, train: 196, dye: 0x1d3637,
  },
  ironwright: {
    pattern: "brute", face: 283, side: 753, back: 1247, floor: 1011,
    hair: 27, jaw: 154, headRadius: 48, shoulder: 135, elbow: 165, wrist: 184, handY: 514, handZ: 25,
    waist: 102, belt: 411, hip: 59, knee: 85, ankle: 94, sole: 50, shoeOffset: 14,
    hem: 783, span: 172, depth: 105, train: 148, dye: 0x382820,
  },
};
