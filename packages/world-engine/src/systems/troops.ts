import { randomUUID } from "crypto";
import type {
  TroopDefinition,
  TroopInstance,
  TrainingQueueEntry,
  BuildingInstance,
  Plot,
  ResourceBundle,
  TeamColor,
} from "@super-world/shared";

// ─── Troop Definitions ──────────────────────────────────────────────────────

export const TROOP_DEFINITIONS: Map<string, TroopDefinition> = new Map([
  [
    "pawn",
    {
      id: "pawn",
      name: "Pawn",
      hp: 30,
      attack: 5,
      defense: 2,
      speed: 1,
      range: 1,
      trainingCost: { food: 10 },
      trainingTicks: 60, // 3 seconds
      trainingBuildingId: "homestead",
      trainingBuildingMinLevel: 1,
      spriteId: "Pawn",
    },
  ],
  [
    "warrior",
    {
      id: "warrior",
      name: "Warrior",
      hp: 80,
      attack: 15,
      defense: 8,
      speed: 1,
      range: 1,
      trainingCost: { metal: 30, food: 20 },
      trainingTicks: 120, // 6 seconds
      trainingBuildingId: "barracks",
      trainingBuildingMinLevel: 1,
      spriteId: "Warrior",
    },
  ],
  [
    "archer",
    {
      id: "archer",
      name: "Archer",
      hp: 50,
      attack: 12,
      defense: 3,
      speed: 1,
      range: 4,
      trainingCost: { wood: 20, metal: 15 },
      trainingTicks: 100, // 5 seconds
      trainingBuildingId: "archery_range",
      trainingBuildingMinLevel: 1,
      spriteId: "Archer",
    },
  ],
  [
    "lancer",
    {
      id: "lancer",
      name: "Lancer",
      hp: 100,
      attack: 10,
      defense: 12,
      speed: 1,
      range: 1,
      trainingCost: { metal: 40, food: 30 },
      trainingTicks: 160, // 8 seconds
      trainingBuildingId: "barracks",
      trainingBuildingMinLevel: 2,
      spriteId: "Lancer",
    },
  ],
  [
    "monk",
    {
      id: "monk",
      name: "Monk",
      hp: 40,
      attack: 0,
      defense: 5,
      speed: 1,
      range: 2,
      trainingCost: { essence: 50 },
      trainingTicks: 140, // 7 seconds
      trainingBuildingId: "monastery",
      trainingBuildingMinLevel: 1,
      spriteId: "Monk",
    },
  ],
]);

// ─── Training System ─────────────────────────────────────────────────────────

export class TroopTrainingSystem {
  private trainingQueues: Map<string, TrainingQueueEntry[]> = new Map();
  private troops: Map<string, TroopInstance> = new Map();
  private maxQueueSize = 5;

  /** Start training a troop at a building. Returns error message or null. */
  startTraining(
    troopDefId: string,
    buildingId: string,
    building: BuildingInstance,
    plot: Plot,
  ): string | null {
    const def = TROOP_DEFINITIONS.get(troopDefId);
    if (!def) return "Unknown troop type.";

    // Check building type
    if (building.definitionId !== def.trainingBuildingId) {
      return `${def.name} must be trained at a ${def.trainingBuildingId}.`;
    }
    if (!building.constructed) return "Building not finished.";
    if (building.level < def.trainingBuildingMinLevel) {
      return `Requires ${def.trainingBuildingId} level ${def.trainingBuildingMinLevel}.`;
    }

    // Check queue size
    const queue = this.trainingQueues.get(buildingId) ?? [];
    if (queue.length >= this.maxQueueSize) return "Training queue full.";

    // Check affordability
    const stored = plot.storedResources as Record<string, number>;
    const cost = def.trainingCost as Record<string, number>;
    for (const [res, amt] of Object.entries(cost)) {
      if ((stored[res] ?? 0) < amt) return "Not enough resources.";
    }

    // Deduct cost
    for (const [res, amt] of Object.entries(cost)) {
      stored[res] = (stored[res] ?? 0) - amt;
    }

    // Add to queue
    queue.push({ troopDefId, ticksRemaining: def.trainingTicks });
    this.trainingQueues.set(buildingId, queue);

    return null;
  }

  /** Tick training queues. Returns newly spawned troops. */
  tick(
    buildings: Map<string, BuildingInstance>,
  ): TroopInstance[] {
    const spawned: TroopInstance[] = [];

    for (const [buildingId, queue] of this.trainingQueues) {
      if (queue.length === 0) continue;

      const building = buildings.get(buildingId);
      if (!building || !building.constructed) continue;

      // Progress first item in queue
      const entry = queue[0]!;
      entry.ticksRemaining--;

      if (entry.ticksRemaining <= 0) {
        queue.shift();
        const def = TROOP_DEFINITIONS.get(entry.troopDefId);
        if (def) {
          const troop: TroopInstance = {
            id: `troop-${randomUUID().slice(0, 8)}`,
            definitionId: entry.troopDefId,
            ownerId: building.ownerId,
            plotId: building.plotId,
            position: { ...building.position },
            currentHp: def.hp,
            maxHp: def.hp,
            teamColor: building.teamColor,
            state: "idle",
          };
          this.troops.set(troop.id, troop);
          spawned.push(troop);
        }
      }
    }

    return spawned;
  }

  getTroop(id: string): TroopInstance | undefined {
    return this.troops.get(id);
  }

  getAllTroops(): TroopInstance[] {
    return Array.from(this.troops.values());
  }

  getTroopsByOwner(ownerId: string): TroopInstance[] {
    return this.getAllTroops().filter((t) => t.ownerId === ownerId);
  }

  getTrainingQueue(buildingId: string): TrainingQueueEntry[] {
    return this.trainingQueues.get(buildingId) ?? [];
  }

  removeTroop(id: string): void {
    this.troops.delete(id);
  }

  /** Deploy troops for a raid (changes state to deployed). */
  deployTroops(troopIds: string[]): TroopInstance[] {
    const deployed: TroopInstance[] = [];
    for (const id of troopIds) {
      const troop = this.troops.get(id);
      if (troop && troop.state === "idle") {
        troop.state = "deployed";
        deployed.push(troop);
      }
    }
    return deployed;
  }
}
