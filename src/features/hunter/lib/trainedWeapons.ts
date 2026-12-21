// A Hunter Marksman's rifle and pistol become trained weapons from level 3
// (Deadly Rifleman, core-rulebook.txt [page 60]): the Trained Hunter's Rifle
// deals 1d12 at 150/600 ft, and the Trained Pistol gains Light and Close Range.
import { WEAPON_FACTS, type WeaponFacts } from "@/data/weapons";
import type { HunterCard } from "@/types";

const TRAINED: Record<string, Partial<WeaponFacts>> = {
  "hunter-rifle": { damage: "1d12", properties: "Ammunition (150/600; Bullet), Two-Handed" },
  pistol: { properties: "Ammunition (30/90; Bullet), Light, Close Range" },
};

export function isTrainedWeapon(card: Pick<HunterCard, "subclassId" | "level">, id: string): boolean {
  return card.subclassId === "marksman" && (card.level || 1) >= 3 && id in TRAINED;
}

/** The weapon's facts as this hunter wields it. */
export function weaponFactsFor(card: Pick<HunterCard, "subclassId" | "level">, id: string): WeaponFacts | undefined {
  const facts = WEAPON_FACTS[id];
  return facts && isTrainedWeapon(card, id) ? { ...facts, ...TRAINED[id] } : facts;
}
