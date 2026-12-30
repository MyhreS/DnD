import type { Plan } from "./model";
export const tables = ["random", "wander"] as const;
export type Table = (typeof tables)[number];
export type Draw = {
  id: string;
  name: string;
  slot: number;
  total: number;
  stretch: number;
};
export function drawGroup(
  p: Plan,
  table: Table,
  random = Math.random,
  stretch = p.history.length,
): Draw | undefined {
  const groups = new Map(p.formations?.map((g) => [g.id, g]));
  const entries = (p.tables?.[table] ?? []).filter((id) => groups.has(id));
  if (!entries.length) return;
  const slot = Math.floor(random() * entries.length);
  const id = entries[slot];
  return {
    id,
    name: groups.get(id)!.name,
    slot: slot + 1,
    total: entries.length,
    stretch,
  };
}
export function forgetGroup(p: Plan, id: string) {
  const tables = {
    random: p.tables?.random?.filter((k) => k !== id) ?? [],
    wander: p.tables?.wander?.filter((k) => k !== id) ?? [],
  };
  const reserves = { ...p.reserves };
  delete reserves[id];
  return {
    reserves,
    formations: p.formations?.filter((g) => g.id !== id),
    tables,
  };
}
