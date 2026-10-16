import { randomUUID } from "crypto";
import type {
  RaidInstance,
  RaidResult,
  TroopInstance,
  BuildingInstance,
  Plot,
  ShieldState,
  ResourceBundle,
} from "@super-world/shared";
import { TROOP_DEFINITIONS } from "./troops.js";

const RAID_MAX_TICKS = 200; // 10 seconds at 20 TPS
const SHIELD_DURATION_TICKS = 20 * 60 * 6; // 6 real minutes
const LOOT_PERCENT_PER_DESTRUCTION = 0.5; // 50% of stored resources at 100% destruction

export class RaidSystem {
  private raids: Map<string, RaidInstance> = new Map();
  private shields: Map<string, ShieldState> = new Map();

  /** Check if a plot is shielded. */
  isShielded(plotId: string, currentTick: number): boolean {
    const shield = this.shields.get(plotId);
    if (!shield || !shield.active) return false;
    if (currentTick >= shield.expiresAtTick) {
      shield.active = false;
      return false;
    }
    return true;
  }

  /** Start a raid. Returns error message or raid ID. */
  startRaid(
    attackerId: string,
    defenderId: string,
    attackerPlotId: string,
    defenderPlotId: string,
    attackerTroops: TroopInstance[],
    defenderTroops: TroopInstance[],
    currentTick: number,
  ): { raidId?: string; error?: string } {
    if (this.isShielded(defenderPlotId, currentTick)) {
      return { error: "Target is shielded." };
    }
    if (attackerTroops.length === 0) {
      return { error: "No troops to deploy." };
    }

    const raidId = `raid-${randomUUID().slice(0, 8)}`;
    const raid: RaidInstance = {
      id: raidId,
      attackerId,
      defenderId,
      attackerPlotId,
      defenderPlotId,
      attackerTroops: attackerTroops.map((t) => ({ ...t, state: "fighting" as const })),
      defenderTroops: defenderTroops.map((t) => ({ ...t, state: "fighting" as const })),
      ticksElapsed: 0,
      maxTicks: RAID_MAX_TICKS,
      result: null,
      active: true,
    };

    this.raids.set(raidId, raid);
    return { raidId };
  }

  /** Process one tick of all active raids. Returns completed raid results. */
  tick(
    buildings: Map<string, BuildingInstance>,
    plots: Map<string, Plot>,
  ): RaidResult[] {
    const results: RaidResult[] = [];

    for (const [raidId, raid] of this.raids) {
      if (!raid.active) continue;

      raid.ticksElapsed++;

      // Combat: each attacker attacks nearest defender, then buildings
      for (const attacker of raid.attackerTroops) {
        if (attacker.currentHp <= 0) continue;
        const aDef = TROOP_DEFINITIONS.get(attacker.definitionId);
        if (!aDef) continue;

        // Find living defender to attack
        const defender = raid.defenderTroops.find((d) => d.currentHp > 0);
        if (defender) {
          const dDef = TROOP_DEFINITIONS.get(defender.definitionId);
          const defVal = dDef?.defense ?? 0;
          const damage = Math.max(1, aDef.attack - defVal * 0.5);
          defender.currentHp -= damage;
          if (defender.currentHp <= 0) {
            defender.state = "dead";
          }
        }
      }

      // Defenders fight back
      for (const defender of raid.defenderTroops) {
        if (defender.currentHp <= 0) continue;
        const dDef = TROOP_DEFINITIONS.get(defender.definitionId);
        if (!dDef || dDef.attack <= 0) continue;

        const target = raid.attackerTroops.find((a) => a.currentHp > 0);
        if (target) {
          const tDef = TROOP_DEFINITIONS.get(target.definitionId);
          const defVal = tDef?.defense ?? 0;
          const damage = Math.max(1, dDef.attack - defVal * 0.5);
          target.currentHp -= damage;
          if (target.currentHp <= 0) {
            target.state = "dead";
          }
        }
      }

      // Check end conditions
      const attackersAlive = raid.attackerTroops.filter((t) => t.currentHp > 0).length;
      const defendersAlive = raid.defenderTroops.filter((t) => t.currentHp > 0).length;
      const timedOut = raid.ticksElapsed >= raid.maxTicks;

      if (attackersAlive === 0 || timedOut || defendersAlive === 0) {
        // Calculate destruction based on remaining attackers
        const destructionPercent = attackersAlive === 0
          ? 0
          : Math.min(1, attackersAlive / Math.max(1, raid.attackerTroops.length));

        // Calculate loot
        const defenderPlot = plots.get(raid.defenderPlotId);
        const lootStolen: Record<string, number> = {};
        if (defenderPlot && destructionPercent > 0) {
          const stored = defenderPlot.storedResources as Record<string, number>;
          for (const [res, amt] of Object.entries(stored)) {
            const stolen = Math.floor((amt as number) * destructionPercent * LOOT_PERCENT_PER_DESTRUCTION);
            if (stolen > 0) {
              lootStolen[res] = stolen;
              stored[res] = (stored[res] ?? 0) - stolen;
            }
          }
          // Add loot to attacker's plot
          const attackerPlot = plots.get(raid.attackerPlotId);
          if (attackerPlot) {
            const aStored = attackerPlot.storedResources as Record<string, number>;
            for (const [res, amt] of Object.entries(lootStolen)) {
              aStored[res] = (aStored[res] ?? 0) + amt;
            }
          }
        }

        const result: RaidResult = {
          raidId: raid.id,
          attackerWon: destructionPercent > 0,
          destructionPercent: Math.round(destructionPercent * 100),
          lootStolen: lootStolen as ResourceBundle,
          attackerLosses: raid.attackerTroops.filter((t) => t.currentHp <= 0).length,
          defenderLosses: raid.defenderTroops.filter((t) => t.currentHp <= 0).length,
        };

        raid.result = result;
        raid.active = false;
        results.push(result);

        // Apply shield to defender
        this.shields.set(raid.defenderPlotId, {
          active: true,
          expiresAtTick: 0, // Will be set by caller with current tick
        });
      }
    }

    return results;
  }

  /** Apply shield with current tick. */
  applyShield(plotId: string, currentTick: number): void {
    this.shields.set(plotId, {
      active: true,
      expiresAtTick: currentTick + SHIELD_DURATION_TICKS,
    });
  }

  getRaid(id: string): RaidInstance | undefined {
    return this.raids.get(id);
  }

  getActiveRaids(): RaidInstance[] {
    return Array.from(this.raids.values()).filter((r) => r.active);
  }

  getShield(plotId: string): ShieldState | undefined {
    return this.shields.get(plotId);
  }

  /** Cleanup completed raids older than a threshold. */
  cleanup(currentTick: number): void {
    for (const [id, raid] of this.raids) {
      if (!raid.active && raid.ticksElapsed > 0) {
        this.raids.delete(id);
      }
    }
  }
}
