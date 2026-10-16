// Map
export { TileGrid } from "./map/maze.js";
export { GameTile } from "./map/tile.js";
export { findPath } from "./map/pathfinder.js";
export { SpatialIndex } from "./map/spatial-index.js";
export { loadTiledMap } from "./map/tiled-loader.js";
export type { TiledMap } from "./map/tiled-loader.js";

// Entities
export { Character } from "./entities/character.js";
export { NPC_ARCHETYPES } from "./entities/npc.js";
export type { NPCDefinition, NPCBehavior } from "./entities/npc.js";
export { ItemRegistry, ITEM_REGISTRY } from "./entities/item.js";
export type { ItemDefinition } from "./entities/item.js";
export { createResourceNode } from "./entities/object.js";
export type { WorldObject, WorldObjectType } from "./entities/object.js";

// Base
export { BUILDING_REGISTRY, createBuildingInstance, getBuildingDefinition } from "./base/building.js";
export { PlotManager } from "./base/plot.js";
export { tickConstruction } from "./base/construction.js";
export { calculateDefenseScore, resolveRaid } from "./base/defense.js";
export type { RaidResult } from "./base/defense.js";
export { tickProduction } from "./base/production.js";
export { calculateAdjacencyBonuses } from "./base/adjacency.js";
export type { AdjacencyBonus } from "./base/adjacency.js";

// Economy
export {
  addResources,
  subtractResources,
  canAfford,
  clampToStorage,
  emptyBundle,
  bundleTotal,
} from "./economy/resources.js";
export { RECIPE_REGISTRY, executeCraft } from "./economy/crafting.js";
export type { CraftResult } from "./economy/crafting.js";
export { createOffer, acceptOffer, cancelOffer, isOfferExpired } from "./economy/trading.js";
export { Market } from "./economy/market.js";

// Systems
export { tickMovement } from "./systems/movement.js";
export { calculateDamage, resolveCombat } from "./systems/combat.js";
export {
  addItem,
  removeItem,
  hasItem,
  hasSpace,
  getItemCount,
  createInventory,
} from "./systems/inventory.js";
export { tickSpawning } from "./systems/spawning.js";
export { grantXP, checkLevelUp, createSkill, getXpForLevel } from "./systems/skills.js";
export { WorldEventScheduler } from "./systems/world-events.js";
export type { WorldEvent, WorldEventType } from "./systems/world-events.js";
export { ActionExecutor } from "./systems/action-executor.js";
export type { ActiveAction, ActionResult } from "./systems/action-executor.js";
export { TroopTrainingSystem, TROOP_DEFINITIONS } from "./systems/troops.js";
export { RaidSystem } from "./systems/raid.js";
export { AllianceSystem } from "./systems/alliances.js";
export type { Alliance } from "./systems/alliances.js";

// World
export { World } from "./world.js";
