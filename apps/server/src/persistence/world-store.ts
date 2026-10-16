import type { SQLiteDatabase } from "./database.js";
import type { World } from "@super-world/world-engine";
import { Character } from "@super-world/world-engine";
import type {
  TileCoord,
  TeamColor,
  CharacterStats,
  Skill,
  SkillType,
  Inventory,
  BuildingInstance,
  Plot,
  ResourceBundle,
} from "@super-world/shared";
import type { WorldObject } from "@super-world/world-engine";

/** Structured save data returned by load(). */
export interface WorldSaveData {
  tick: number;
  gameTime: number;
  gameDay: number;
}

/**
 * Full save/load for the World state using SQLiteDatabase.
 *
 * Uses the granular save/load methods on SQLiteDatabase to persist each
 * entity category (characters, buildings, plots, world objects) individually
 * in their own tables.
 */
export class WorldStore {
  private db: SQLiteDatabase;

  constructor(db: SQLiteDatabase) {
    this.db = db;
  }

  /** Persist the full world state atomically. */
  save(world: World): void {
    // Save world-level scalars
    this.db.saveWorldState(world.tick, world.gameTime, world.gameDay);

    // Save characters
    for (const c of world.getAllCharacters()) {
      this.db.saveCharacter({
        id: c.id,
        name: c.name,
        position: c.position,
        teamColor: c.teamColor,
        stats: c.stats,
        skills: c.skills,
        inventory: c.inventory,
        alive: c.alive,
        ownerId: null,
        agentProfileId: c.agentProfileId,
        spriteId: c.spriteId,
        animationState: c.animationState,
      });
    }

    // Save all buildings
    for (const b of world.getAllBuildings()) {
      this.db.saveBuilding(b);
    }

    // Save plots
    for (const plot of world.plotManager.getAllPlots()) {
      this.db.savePlot({
        id: plot.id,
        ownerId: plot.ownerId,
        origin: plot.origin,
        width: plot.width,
        height: plot.height,
        defenseScore: plot.defenseScore,
        storageCapacity: plot.storageCapacity,
        storedResources: plot.storedResources,
      });
    }

    // Save all world objects
    for (const obj of world.getAllWorldObjects()) {
      this.db.saveWorldObject(obj);
    }
  }

  /** Check whether a saved world exists. */
  exists(): boolean {
    return this.db.loadWorldState() != null;
  }

  /** Load and restore saved state into a live World instance. */
  restoreInto(world: World): boolean {
    const worldState = this.db.loadWorldState();
    if (!worldState) return false;

    // 1. Restore world-level scalars
    world.tick = worldState.tick;
    world.gameTime = worldState.gameTime;
    world.gameDay = worldState.gameDay;

    // 2. Clear existing characters
    for (const existing of world.getAllCharacters()) {
      world.removeCharacter(existing.id);
    }

    // 3. Restore characters
    const characters = this.db.getCharactersDeserialized();
    for (const sc of characters) {
      const char = new Character(
        sc.id,
        sc.name,
        sc.position,
        sc.teamColor as TeamColor,
      );
      char.alive = sc.alive;
      char.stats = sc.stats as CharacterStats;
      char.inventory = sc.inventory as Inventory;
      char.plotId = sc.ownerId;
      char.agentProfileId = sc.agentProfileId;
      char.spriteId = sc.spriteId ?? "Blue/Warrior";
      char.animationState = sc.animationState ?? "idle";

      // Restore skills from plain object to Map
      const skillsObj = sc.skills as Record<string, Skill>;
      const skillsMap = new Map<SkillType, Skill>();
      for (const [key, value] of Object.entries(skillsObj)) {
        skillsMap.set(key as SkillType, value);
      }
      char.skills = skillsMap;

      world.addCharacter(char);
    }

    // 4. Restore plots
    const plots = this.db.getPlots();
    for (const sp of plots) {
      const plot = world.createPlot(sp.ownerId, sp.origin as TileCoord);

      // Patch with saved data
      (plot as unknown as Record<string, unknown>).id = sp.id;
      plot.width = sp.width;
      plot.height = sp.height;
      plot.defenseScore = sp.defenseScore;
      plot.storageCapacity = sp.storageCapacity as ResourceBundle;
      plot.storedResources = sp.storedResources as ResourceBundle;

      // Re-key internal map
      const mgr = world.plotManager as unknown as {
        plots: Map<string, Plot>;
      };
      for (const [key, value] of mgr.plots) {
        if (value === plot && key !== sp.id) {
          mgr.plots.delete(key);
          break;
        }
      }
      mgr.plots.set(sp.id, plot);
    }

    // 5. Restore buildings
    const buildings = this.db.getBuildings();
    const worldPrivate = world as unknown as {
      buildings: Map<string, BuildingInstance>;
    };
    for (const b of buildings) {
      const instance: BuildingInstance = {
        id: b.id,
        definitionId: b.definitionId,
        ownerId: b.ownerId,
        plotId: b.plotId,
        position: b.position as TileCoord,
        level: b.level,
        hitPoints: b.hitPoints,
        constructionProgress: b.constructionProgress,
        constructed: b.constructed,
        productionStartTick: b.productionStartTick,
        teamColor: b.teamColor as TeamColor,
      };
      worldPrivate.buildings.set(instance.id, instance);
      world.spatialIndex.updateEntityPosition(instance.id, instance.position);
    }

    // Restore plot buildingIds
    for (const sp of plots) {
      const plot = world.plotManager.getPlot(sp.id);
      if (plot) {
        plot.buildingIds = buildings
          .filter((b) => b.plotId === sp.id)
          .map((b) => b.id);
      }
    }

    // 6. Restore world objects
    const worldObjects = this.db.getWorldObjects();
    for (const obj of worldObjects) {
      world.addWorldObject({
        id: obj.id,
        type: obj.type as "resource_node" | "furniture" | "interactable" | "decoration",
        name: obj.name,
        position: obj.position as TileCoord,
        blocking: obj.blocking,
        spriteId: obj.spriteId,
        resourceType: obj.resourceType as any,
        resourceAmount: obj.resourceAmount,
        maxResourceAmount: obj.maxResourceAmount,
        depleted: obj.depleted,
        respawnTicksRemaining: obj.respawnTicksRemaining,
      });
    }

    return true;
  }
}
