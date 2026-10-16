import { describe, it, expect } from "vitest";
import { calculateDamage, resolveCombat } from "../systems/combat.js";
import type { CharacterStats } from "@super-world/shared";

function makeStats(overrides: Partial<CharacterStats> = {}): CharacterStats {
  return {
    maxHp: 100,
    currentHp: 100,
    attack: 10,
    defense: 5,
    speed: 1,
    gatherRate: 1,
    craftRate: 1,
    buildRate: 1,
    ...overrides,
  };
}

describe("combat", () => {
  it("calculates damage correctly", () => {
    const attacker = makeStats({ attack: 10 });
    const defender = makeStats({ defense: 5 });
    // damage = max(1, floor(10 * 1.5 - 5 * 0.5)) = max(1, floor(15 - 2.5)) = 12
    expect(calculateDamage(attacker, defender)).toBe(12);
  });

  it("applies minimum damage when defense is high", () => {
    const attacker = makeStats({ attack: 1 });
    const defender = makeStats({ defense: 100 });
    // damage = max(1, floor(1 * 1.5 - 100 * 0.5)) = max(1, floor(-48.5)) = 1
    expect(calculateDamage(attacker, defender)).toBe(1);
  });

  it("resolves combat with defender surviving", () => {
    const attackerStats = makeStats({ attack: 10 });
    const defenderStats = makeStats({ defense: 5, currentHp: 100 });
    const result = resolveCombat("a1", attackerStats, "d1", defenderStats);
    expect(result.attackerId).toBe("a1");
    expect(result.defenderId).toBe("d1");
    expect(result.damageDealt).toBe(12);
    expect(result.defenderDefeated).toBe(false);
  });

  it("resolves combat with defender defeated", () => {
    const attackerStats = makeStats({ attack: 50 });
    const defenderStats = makeStats({ defense: 2, currentHp: 10 });
    // damage = max(1, floor(50 * 1.5 - 2 * 0.5)) = max(1, 74) = 74
    const result = resolveCombat("a1", attackerStats, "d1", defenderStats);
    expect(result.damageDealt).toBe(74);
    expect(result.defenderDefeated).toBe(true);
  });
});
