import { httpsCallable } from "firebase/functions";
import { functions } from "@/lib/firebase";
export const permissions = {
  move: "Move",
  rotate: "Aim light",
  ping: "Ping GM",
  measure: "Measure",
  rite: "Rite preview",
  conditions: "Conditions",
  inspect: "Shared note",
};
export type Grant = keyof typeof permissions;
export type View = {
  grants: Grant[];
  cells: number[];
  conditions: string[];
  note: string;
};
export type Intent = { kind: "move" | "rotate" | "ping"; cell: number };
export type Answer = {
  version: string;
  remaining: number;
  view: View;
  request?: Intent | null;
};
export const delveSeat = httpsCallable<Record<string, unknown>, Answer>(
  functions,
  "delveSeat",
);
export function offset(cell: number) {
  return { x: (cell % 25) - 12, y: Math.floor(cell / 25) - 12 };
}
