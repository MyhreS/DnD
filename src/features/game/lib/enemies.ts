import type { Combatant, EnemyStats, EnemyTemplate } from "@/types";

export function battleStats(template: EnemyTemplate): EnemyStats {
  const stats = templateStats(template);
  const dice = template.hpFormula?.replace(/\s/g, "").replace("−", "-").match(/^(\d+)d(\d+)([+-]\d+)?$/i);
  if (!dice || +dice[1] > 1000 || +dice[2] > 1000 || !+dice[1] || !+dice[2]) return stats;
  let hp = Number(dice[3] ?? 0);
  for (let i = 0; i < +dice[1]; i++) hp += Math.floor(Math.random() * +dice[2]) + 1;
  return { ...stats, maxHp: Math.max(1, Math.min(9999, hp)) };
}

export function templateStats(template: EnemyTemplate): EnemyStats {
  return {
    name: template.name,
    initiative: template.initiative,
    ac: template.ac,
    maxHp: template.maxHp,
    note: template.note,
    hideHp: template.hideHp,
    hideStats: template.hideStats,
  };
}

export function combatantBaseStats(combatant: Combatant): EnemyStats {
  if (combatant.baseStats) return combatant.baseStats;
  return {
    name: combatant.name,
    initiative: combatant.initiative,
    ac: combatant.ac ?? null,
    maxHp: combatant.maxHp == null ? null : Math.max(1, combatant.maxHp),
    note: combatant.note ?? null,
    hideHp: combatant.hideHp === true,
    hideStats: combatant.hideStats === true,
  };
}

export function resetEnemyPatch(combatant: Combatant): Partial<Combatant> {
  const stats = combatantBaseStats(combatant);
  return {
    ...stats,
    currentHp: stats.maxHp,
    tempHp: null,
    damageTaken: stats.maxHp === null ? 0 : null,
    defeated: false,
    conditions: [],
    conditionSince: {},
  };
}
