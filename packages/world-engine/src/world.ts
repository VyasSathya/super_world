import type {
  TileCoord,
  TeamColor,
  BuildingInstance,
  Plot,
  BuildingDefinition,
  ResourceBundle,
  SpawnPoint,
} from "@super-world/shared";
import { GAME_MINUTES_PER_REAL_SECOND, TICK_RATE } from "@super-world/shared";
import { TileGrid } from "./map/maze.js";
import { SpatialIndex } from "./map/spatial-index.js";
import { Character } from "./entities/character.js";
import type { WorldObject } from "./entities/object.js";
import { PlotManager } from "./base/plot.js";
import { BUILDING_REGISTRY, createBuildingInstance } from "./base/building.js";
import { tickConstruction } from "./base/construction.js";
import { tickProduction } from "./base/production.js";
import { Market } from "./economy/market.js";
import { WorldEventScheduler } from "./systems/world-events.js";
import { tickMovement } from "./systems/movement.js";
import { tickSpawning } from "./systems/spawning.js";

export class World {
  tick: number = 0;
  gameTime: number = 8; // start at 8 AM
  gameDay: number = 1;

  readonly grid: TileGrid;
  readonly spatialIndex: SpatialIndex;
  readonly plotManager: PlotManager;
  readonly market: Market;
  readonly eventScheduler: WorldEventScheduler;

  private characters: Map<string, Character>;
  private buildings: Map<string, BuildingInstance>;
  private worldObjects: Map<string, WorldObject>;
  private buildingDefs: Map<string, BuildingDefinition>;
  private spawnPoints: SpawnPoint[];

  constructor(width: number, height: number) {
    this.grid = new TileGrid(width, height);
    this.spatialIndex = new SpatialIndex();
    this.plotManager = new PlotManager();
    this.market = new Market();
    this.eventScheduler = new WorldEventScheduler();
    this.characters = new Map();
    this.buildings = new Map();
    this.worldObjects = new Map();
    this.buildingDefs = new Map(BUILDING_REGISTRY);
    this.spawnPoints = [];
  }

  /** Run one simulation tick. */
  tickUpdate(dt: number = 1): void {
    this.tick++;

    // 1. Tick movement
    const moves = tickMovement(this.characters, this.grid);
    for (const move of moves) {
      this.spatialIndex.updateEntityPosition(move.characterId, move.to);
    }

    // 2. Tick construction
    const plots = new Map<string, Plot>();
    for (const plot of this.plotManager.getAllPlots()) {
      plots.set(plot.id, plot);
    }
    tickConstruction(this.buildings, plots, dt);

    // 3. Tick production
    tickProduction(this.buildings, plots, this.buildingDefs, this.tick);

    // 4. Tick spawning
    tickSpawning(this.spawnPoints, this.tick);

    // 5. Tick market
    this.market.tickMarket();

    // 6. Tick world events
    this.eventScheduler.tickEvents(this.tick);

    // 7. Update game time
    const minutesPerTick = GAME_MINUTES_PER_REAL_SECOND / TICK_RATE;
    this.gameTime += minutesPerTick / 60; // convert minutes to hours
    if (this.gameTime >= 24) {
      this.gameTime -= 24;
      this.gameDay++;
    }
  }

  // Entity CRUD
  addCharacter(character: Character): void {
    this.characters.set(character.id, character);
    this.spatialIndex.updateEntityPosition(character.id, character.position);
  }

  removeCharacter(id: string): void {
    this.characters.delete(id);
    this.spatialIndex.removeEntity(id);
  }

  getCharacter(id: string): Character | undefined {
    return this.characters.get(id);
  }

  getAllCharacters(): Character[] {
    return Array.from(this.characters.values());
  }

  // Building operations
  placeBuilding(
    definitionId: string,
    ownerId: string,
    plotId: string,
    position: TileCoord,
    teamColor: TeamColor,
  ): BuildingInstance | null {
    const def = this.buildingDefs.get(definitionId);
    if (!def) return null;

    if (!this.plotManager.canPlaceBuilding(plotId, position, def, this.buildings, this.buildingDefs)) {
      return null;
    }

    const instance = createBuildingInstance(definitionId, ownerId, plotId, position, teamColor);
    if (!instance) return null;

    this.buildings.set(instance.id, instance);
    this.plotManager.addBuildingToPlot(plotId, instance.id);

    return instance;
  }

  getBuilding(id: string): BuildingInstance | undefined {
    return this.buildings.get(id);
  }

  removeBuilding(id: string): void {
    const building = this.buildings.get(id);
    if (building) {
      this.plotManager.removeBuildingFromPlot(building.plotId, id);
      this.buildings.delete(id);
    }
  }

  getBuildingDefinition(id: string): BuildingDefinition | undefined {
    return this.buildingDefs.get(id);
  }

  // World object operations
  addWorldObject(obj: WorldObject): void {
    this.worldObjects.set(obj.id, obj);
    this.spatialIndex.updateEntityPosition(obj.id, obj.position);
  }

  getWorldObject(id: string): WorldObject | undefined {
    return this.worldObjects.get(id);
  }

  // Spatial queries
  getEntitiesInRadius(center: TileCoord, radius: number): string[] {
    return this.spatialIndex.getEntitiesInRadius(center, radius);
  }

  getCharactersInRadius(center: TileCoord, radius: number): Character[] {
    const ids = this.spatialIndex.getEntitiesInRadius(center, radius);
    const result: Character[] = [];
    for (const id of ids) {
      const char = this.characters.get(id);
      if (char) result.push(char);
    }
    return result;
  }

  // Plot operations
  createPlot(ownerId: string, origin: TileCoord): Plot {
    return this.plotManager.createPlot(ownerId, origin);
  }

  getPlot(id: string): Plot | undefined {
    return this.plotManager.getPlot(id);
  }

  // Spawn points
  addSpawnPoint(sp: SpawnPoint): void {
    this.spawnPoints.push(sp);
  }

  // Action-executor helpers
  getAllWorldObjects(): WorldObject[] {
    return Array.from(this.worldObjects.values());
  }

  removeWorldObject(id: string): void {
    this.worldObjects.delete(id);
    this.spatialIndex.removeEntity(id);
  }

  getAllBuildings(): BuildingInstance[] {
    return Array.from(this.buildings.values());
  }

  getWorldObjectsInRadius(center: TileCoord, radius: number): WorldObject[] {
    const ids = this.spatialIndex.getEntitiesInRadius(center, radius);
    const result: WorldObject[] = [];
    for (const id of ids) {
      const obj = this.worldObjects.get(id);
      if (obj) result.push(obj);
    }
    return result;
  }

  getBuildingsOnPlot(plotId: string): BuildingInstance[] {
    const result: BuildingInstance[] = [];
    for (const building of this.buildings.values()) {
      if (building.plotId === plotId) result.push(building);
    }
    return result;
  }
}
