import type { CharacterStats, CombatResult } from "@super-world/shared";
import {
  COMBAT_DAMAGE_MULTIPLIER,
  COMBAT_DEFENSE_FACTOR,
  COMBAT_MIN_DAMAGE,
} from "@super-world/shared";

export function calculateDamage(
  attackerStats: CharacterStats,
  defenderStats: CharacterStats,
): number {
  const rawDamage =
    attackerStats.attack * COMBAT_DAMAGE_MULTIPLIER -
    defenderStats.defense * COMBAT_DEFENSE_FACTOR;
  return Math.max(COMBAT_MIN_DAMAGE, Math.floor(rawDamage));
}

export function resolveCombat(
  attackerId: string,
  attackerStats: CharacterStats,
  defenderId: string,
  defenderStats: CharacterStats,
): CombatResult {
  const damageDealt = calculateDamage(attackerStats, defenderStats);
  const remainingHp = defenderStats.currentHp - damageDealt;
  const defenderDefeated = remainingHp <= 0;

  return {
    attackerId,
    defenderId,
    damageDealt,
    defenderDefeated,
  };
}
