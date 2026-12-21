// Every weapon in the game, grouped Simple/Martial × Melee/Ranged, each marked
// proficient or not for this hunter — the "which weapons can I use well?" page.
import { ITEM_BY_ID } from "@/data/items";
import { WEAPON_FACTS } from "@/data/weapons";
import { resolvePack } from "@/lib/inventory";
import type { HunterCard } from "@/types";
import { weaponFactsFor } from "./trainedWeapons";
import { weaponKind, weaponProficiency } from "./weaponTraining";
import { weaponMasteryTag } from "./weaponMastery";
import { itemFor } from "@/lib/customItems";

export interface WeaponTrainingRow { id: string; name: string; proficient: boolean; why: string; carried: boolean }
export interface WeaponTrainingGroup {
  kind: string;
  rows: WeaponTrainingRow[];
  /** Set when every weapon in the group shares one answer and reason. */
  shared?: { proficient: boolean; why: string };
}

const ORDER = ["Simple Melee", "Simple Ranged", "Martial Melee", "Martial Ranged"];

export function weaponTrainingList(card: HunterCard): WeaponTrainingGroup[] {
  const carried = new Set(resolvePack(card).map(({ item }) => item.id));
  const groups = new Map<string, WeaponTrainingRow[]>();
  for (const id of Object.keys(WEAPON_FACTS)) {
    const facts = weaponFactsFor(card, id);
    if (!facts || facts.category === "Unarmed") continue;
    const kind = weaponKind(facts);
    const name = ITEM_BY_ID[id]?.name ?? id;
    groups.set(kind, [...(groups.get(kind) ?? []), { id, name, carried: carried.has(id), ...weaponProficiency(card, facts) }]);
  }
  return ORDER.filter((kind) => groups.has(kind)).map((kind) => {
    const rows = groups.get(kind)!;
    const [first] = rows;
    const same = rows.every((row) => row.proficient === first.proficient && row.why === first.why);
    return { kind, rows, shared: same ? { proficient: first.proficient, why: first.why } : undefined };
  });
}

/** For an item row: "Martial Ranged" and whether this hunter is proficient,
 * or null when the item is not a weapon. */
export function weaponTag(card: HunterCard, itemId: string): { kind: string; proficient: boolean; mastery: { mastered: boolean; label: string } } | null {
  const facts = weaponFactsFor(card, itemId);
  const name = itemFor(card, itemId)?.name ?? ITEM_BY_ID[itemId]?.name ?? itemId;
  return facts ? { kind: weaponKind(facts), proficient: weaponProficiency(card, facts).proficient, mastery: weaponMasteryTag(card, name, facts) } : null;
}
