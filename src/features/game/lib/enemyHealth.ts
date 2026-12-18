import type { Combatant } from "@/types";
import type { CombatVitals } from "./combatPresentation";
import { absorbDamage } from "./tempHp";

export type EnemyHealthAction = "damage" | "heal" | "temporary";

/** Both DM surfaces apply the same damage tally, temporary HP and defeat rules. */
export function enemyHealthChange(vitals: CombatVitals, action: EnemyHealthAction, amount: number): Partial<Combatant> | null {
  if (action === "temporary") return { tempHp: Math.max(0, amount) };
  const { maxHp, damageTaken, tempHp } = vitals;
  if (maxHp === null && damageTaken === null) return null;
  const { temp, rest } = absorbDamage(tempHp, action === "damage" ? amount : 0);
  const damage = Math.max(0, (damageTaken ?? 0) + (action === "damage" ? rest : -amount));
  const shield = temp === tempHp ? {} : { tempHp: temp };
  return maxHp === null
    ? { damageTaken: damage, ...shield }
    : { currentHp: maxHp - damage, defeated: damage >= maxHp, ...shield };
}
