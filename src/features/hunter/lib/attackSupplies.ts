// Quick actions on the Attacks page: firing a weapon spends one round of the
// ammunition it names ("Ammunition (100/400; Bullet)"), and throwing a Thrown
// weapon moves one out of the pack into `thrownWeapons` until it is picked up
// after the fight. Pure helpers; the sheet commits the patches they return.
import { ITEMS } from "@/data/items";
import type { WeaponFacts } from "@/data/weapons";
import { resolveInventory } from "@/lib/inventory";
import type { AmmoDamage, HunterCard, SlotAssignment } from "@/types";
import { mergeInventory } from "./mergeInventory";
import { resizeAssignments } from "./equipmentChanges";

export interface AmmoStack {
  /** Inventory item id. */
  id: string;
  name: string;
  count: number;
  /** Extra damage this round deals (Silver Bullets: +4d6 Acid). */
  damage?: AmmoDamage;
}

export interface AmmoSupply {
  /** "Bullet" — the kind the weapon fires. */
  kind: string;
  /** Matching stacks in the pack (Bullets, Silver Bullets…), regular first. */
  stacks: AmmoStack[];
  /** The catalog item to add when the pack has none. */
  defaultId?: string;
}

/** "Ammunition (100/400; Bullet)" → "Bullet". */
export function ammoKind(facts: Pick<WeaponFacts, "properties">): string | undefined {
  return /Ammunition \([^;)]*;\s*([A-Za-z]+)\)/.exec(facts.properties)?.[1];
}

const firesKind = (name: string, kind: string) => new RegExp(`\\b${kind}`, "i").test(name);

/** The ammunition this weapon fires and how much of it the pack holds. */
export function ammoSupply(card: HunterCard, facts: Pick<WeaponFacts, "properties">): AmmoSupply | undefined {
  const kind = ammoKind(facts);
  if (!kind) return undefined;
  const regular = (name: string) => name.toLowerCase() === `${kind.toLowerCase()}s`;
  const stacks = resolveInventory(card)
    .filter(({ item }) => item.category === "Ammunition" && firesKind(item.name, kind))
    .map(({ item, qty }) => ({ id: item.id, name: item.name, count: qty, ...(item.ammoDamage ? { damage: item.ammoDamage } : {}) }))
    .sort((a, b) => Number(regular(b.name)) - Number(regular(a.name)));
  const defaultId = ITEMS.find((item) => item.category === "Ammunition" && regular(item.name))?.id;
  return { kind, stacks, defaultId };
}

/** The stack the weapon fires: the one last chosen for it while any is
 * left, otherwise the first (regular) stack. */
export function loadedStack(card: Pick<HunterCard, "loadedAmmo">, weaponId: string, supply: AmmoSupply): AmmoStack | undefined {
  const chosen = card.loadedAmmo?.[weaponId];
  return supply.stacks.find((stack) => stack.id === chosen) ?? supply.stacks[0];
}

/** "+4d6 Acid" for a special round's extra damage. */
export function ammoDamageText(damage: AmmoDamage): string {
  return `+${damage.dice} ${damage.damageType}`;
}

/** Remember which ammunition this weapon fires. */
export function withLoadedAmmo(card: Pick<HunterCard, "loadedAmmo">, weaponId: string, ammoId: string): Record<string, string> {
  return { ...(card.loadedAmmo ?? {}), [weaponId]: ammoId };
}

/** A weapon with the Thrown property can be thrown and picked up again. */
export function isThrowable(facts: Pick<WeaponFacts, "properties" | "category">): boolean {
  return facts.category !== "Unarmed" && /\bThrown\b/.test(facts.properties);
}

/** How many of this weapon lie where they were thrown. */
export function thrownCount(card: Pick<HunterCard, "thrownWeapons">, id: string): number {
  return Math.max(0, card.thrownWeapons?.[id] ?? 0);
}

/** Every thrown weapon still to pick up, by item id. */
export function thrownList(card: HunterCard): Array<{ id: string; name: string; qty: number }> {
  return Object.entries(card.thrownWeapons ?? {})
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => ({ id, name: (card.customItems ?? []).find((entry) => entry.id === id)?.name ?? ITEMS.find((item) => item.id === id)?.name ?? id, qty }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function withThrown(card: HunterCard, id: string, qty: number): Record<string, number> {
  const next = { ...(card.thrownWeapons ?? {}) };
  if (qty > 0) next[id] = qty;
  else delete next[id];
  return next;
}

type SupplyPatch = Pick<HunterCard, "inventory" | "slotAssignments" | "thrownWeapons">;

/** Throw one (or `count`): it leaves the pack (and its hand, if it was the
 * last one held) and waits in `thrownWeapons`. Null when none is carried. */
export function throwWeapon(card: HunterCard, id: string, count = 1): SupplyPatch | null {
  const carried = (card.inventory ?? []).filter((entry) => entry.itemId === id).reduce((sum, entry) => sum + entry.qty, 0);
  const qty = Math.min(count, carried);
  if (qty <= 0) return null;
  const inventory = mergeInventory(card.inventory ?? [], [{ itemId: id, qty: -qty }]);
  const slotAssignments = { ...(card.slotAssignments ?? {}) };
  const kept = resizeAssignments(slotAssignments[id] ?? [], carried - qty);
  if (kept.length) slotAssignments[id] = kept;
  else delete slotAssignments[id];
  return { inventory, slotAssignments, thrownWeapons: withThrown(card, id, thrownCount(card, id) + qty) };
}

/** Pick thrown weapons back up into the pack. `slots` restores where one was
 * carried (an Undo straight after a throw puts it back in the hand). */
export function pickUpWeapon(card: HunterCard, id: string, count = 1, slots?: Array<SlotAssignment | null>): SupplyPatch | null {
  const qty = Math.min(count, thrownCount(card, id));
  if (qty <= 0) return null;
  const inventory = mergeInventory(card.inventory ?? [], [{ itemId: id, qty }]);
  const slotAssignments = { ...(card.slotAssignments ?? {}) };
  if (slots && slots.length > (slotAssignments[id]?.length ?? 0)) slotAssignments[id] = slots;
  return { inventory, slotAssignments, thrownWeapons: withThrown(card, id, thrownCount(card, id) - qty) };
}
