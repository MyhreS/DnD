import { createContext } from "react";

export type RestRolls = Record<string, { total: number; group: number }>;
export const RestContext = createContext<RestRolls | null>(null);
export const d20 = () => 1 + Math.floor(Math.random() * 20);

export function groupOrder<T extends { id: string; total: number; key: string; hunter: boolean; base?: number }>(rolls: T[]) {
  const byKey = new Map<string, T[]>();
  for (const roll of rolls) {
    const group = byKey.get(roll.key) ?? [];
    group.push(roll);
    byKey.set(roll.key, group);
  }
  return Array.from(byKey.values(), members => {
    members.sort((a, b) => b.total - a.total || a.id.localeCompare(b.id));
    const high = members[0].total;
    if (!members[0].hunter) members.sort((a,b) => (b.base ?? b.total) - (a.base ?? a.total) || a.id.localeCompare(b.id));
    return { members, high, key: members[0].key, hunter: members[0].hunter };
  }).sort((a, b) => b.high - a.high || Number(b.hunter) - Number(a.hunter) || a.key.localeCompare(b.key));
}
