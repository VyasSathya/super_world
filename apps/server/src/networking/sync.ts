import type {
  EntityDelta,
  WorldStateDeltaMessage,
  GameEvent,
} from "@super-world/shared";
import type { World } from "@super-world/world-engine";

export class StateSynchronizer {
  private world: World;
  private previousState: Map<string, string> = new Map();

  constructor(world: World) {
    this.world = world;
  }

  /** Compute entity deltas since last call. */
  computeDeltas(): WorldStateDeltaMessage {
    const entities: EntityDelta[] = [];
    const events: GameEvent[] = [];

    const currentIds = new Set<string>();

    // Characters
    for (const char of this.world.getAllCharacters()) {
      currentIds.add(char.id);
      const serialized = JSON.stringify({
        name: char.name,
        position: char.position,
        animationState: char.animationState,
        alive: char.alive,
        hp: char.stats.currentHp,
      });

      const previous = this.previousState.get(char.id);
      if (!previous) {
        entities.push({
          id: char.id,
          action: "add",
          data: {
            entityType: "character",
            name: char.name,
            position: char.position,
            animationState: char.animationState,
            spriteId: char.spriteId,
            teamColor: char.teamColor,
            hp: char.stats.currentHp,
            maxHp: char.stats.maxHp,
          },
        });
      } else if (previous !== serialized) {
        entities.push({
          id: char.id,
          action: "update",
          data: {
            entityType: "character",
            position: char.position,
            animationState: char.animationState,
            hp: char.stats.currentHp,
          },
        });
      }

      this.previousState.set(char.id, serialized);
    }

    // Buildings
    for (const building of this.world.getAllBuildings()) {
      currentIds.add(building.id);
      const serialized = JSON.stringify({
        constructionProgress: building.constructionProgress,
        constructed: building.constructed,
        level: building.level,
        hitPoints: building.hitPoints,
      });

      const previous = this.previousState.get(building.id);
      if (!previous) {
        entities.push({
          id: building.id,
          action: "add",
          data: {
            entityType: "building",
            definitionId: building.definitionId,
            ownerId: building.ownerId,
            position: building.position,
            constructionProgress: building.constructionProgress,
            constructed: building.constructed,
            level: building.level,
            hitPoints: building.hitPoints,
            teamColor: building.teamColor,
          },
        });
      } else if (previous !== serialized) {
        entities.push({
          id: building.id,
          action: "update",
          data: {
            entityType: "building",
            constructionProgress: building.constructionProgress,
            constructed: building.constructed,
            level: building.level,
            hitPoints: building.hitPoints,
          },
        });
      }

      this.previousState.set(building.id, serialized);
    }

    // World objects (resource nodes)
    for (const obj of this.world.getAllWorldObjects()) {
      currentIds.add(obj.id);
      const serialized = JSON.stringify({
        resourceAmount: obj.resourceAmount,
        depleted: obj.depleted,
      });

      const previous = this.previousState.get(obj.id);
      if (!previous) {
        entities.push({
          id: obj.id,
          action: "add",
          data: {
            entityType: obj.type,
            name: obj.name,
            position: obj.position,
            spriteId: obj.spriteId,
            resourceType: obj.resourceType,
            resourceAmount: obj.resourceAmount,
            depleted: obj.depleted,
          },
        });
      } else if (previous !== serialized) {
        entities.push({
          id: obj.id,
          action: "update",
          data: {
            entityType: obj.type,
            resourceAmount: obj.resourceAmount,
            depleted: obj.depleted,
          },
        });
      }

      this.previousState.set(obj.id, serialized);
    }

    // Check for removes
    for (const [id] of this.previousState) {
      if (!currentIds.has(id)) {
        entities.push({ id, action: "remove" });
        this.previousState.delete(id);
      }
    }

    return {
      type: "world_state_delta",
      tick: this.world.tick,
      gameTime: this.world.gameTime,
      gameDay: this.world.gameDay,
      entities,
      events,
    };
  }

  /** Take a full snapshot (for initial sync to new clients). */
  fullSnapshot(): WorldStateDeltaMessage {
    const entities: EntityDelta[] = [];

    for (const char of this.world.getAllCharacters()) {
      entities.push({
        id: char.id,
        action: "add",
        data: {
          entityType: "character",
          name: char.name,
          position: char.position,
          animationState: char.animationState,
          spriteId: char.spriteId,
          teamColor: char.teamColor,
          hp: char.stats.currentHp,
          maxHp: char.stats.maxHp,
        },
      });
    }

    for (const building of this.world.getAllBuildings()) {
      entities.push({
        id: building.id,
        action: "add",
        data: {
          entityType: "building",
          definitionId: building.definitionId,
          ownerId: building.ownerId,
          position: building.position,
          constructionProgress: building.constructionProgress,
          constructed: building.constructed,
          level: building.level,
          hitPoints: building.hitPoints,
          teamColor: building.teamColor,
        },
      });
    }

    for (const obj of this.world.getAllWorldObjects()) {
      entities.push({
        id: obj.id,
        action: "add",
        data: {
          entityType: obj.type,
          name: obj.name,
          position: obj.position,
          spriteId: obj.spriteId,
          resourceType: obj.resourceType,
          resourceAmount: obj.resourceAmount,
          depleted: obj.depleted,
        },
      });
    }

    return {
      type: "world_state_delta",
      tick: this.world.tick,
      gameTime: this.world.gameTime,
      gameDay: this.world.gameDay,
      entities,
      events: [],
    };
  }
}
