import type { ResourceBundle } from "./economy.js";
import type { TileCoord, TeamColor } from "./world.js";

/**
 * Building categories aligned with Tiny Swords sprite assets:
 * - Castle -> Hearth (town hall)
 * - House1-3 -> Homestead (living)
 * - Tower -> Watchtower (defense)
 * - Archery -> Archery Range (military)
 * - Barracks -> Barracks (military)
 * - Monastery -> Library (research/social)
 */
export type BuildingCategory =
  | "production"
  | "storage"
  | "crafting"
  | "defense"
  | "living"
  | "social"
  | "military"
  | "core";

/** Per-level stats for a building. */
export interface BuildingLevelDef {
  level: number;
  /** Resource cost to build/upgrade to this level. */
  cost: ResourceBundle;
  /** Construction time in ticks. */
  buildTimeTicks: number;
  /** HP at this level. */
  hitPoints: number;
  /** Defense value contribution. */
  defenseValue: number;
  /** Resources produced per production cycle (if production building). */
  productionPerCycle?: ResourceBundle;
  /** Production cycle length in ticks. */
  productionCycleTicks?: number;
  /** Storage capacity bonus (if storage building). */
  storageCapacity?: ResourceBundle;
  /** Population capacity (if living building). */
  populationCapacity?: number;
}

/** Static definition for a building type. */
export interface BuildingDefinition {
  id: string;
  name: string;
  /** Description for the agent to understand purpose. */
  description: string;
  category: BuildingCategory;
  /** Sprite asset ID matching Tiny Swords pack (e.g. "Castle", "Tower"). */
  spriteAssetId: string;
  /** Size in tiles (width x height). */
  size: { width: number; height: number };
  /** Max upgrade level. */
  maxLevel: number;
  /** Per-level definitions. */
  levels: BuildingLevelDef[];
  /** Required buildings before this can be built (building def IDs). */
  prerequisites: string[];
  /** Whether this building is unique per plot (only one allowed). */
  unique: boolean;
}

/** A placed building instance in the world. */
export interface BuildingInstance {
  id: string;
  definitionId: string;
  /** Owner character/player ID. */
  ownerId: string;
  /** Plot this building belongs to. */
  plotId: string;
  /** Position within the plot grid. */
  position: TileCoord;
  level: number;
  /** Current HP. */
  hitPoints: number;
  /** Construction progress 0.0 to 1.0 (1.0 = complete). */
  constructionProgress: number;
  /** Whether construction is finished. */
  constructed: boolean;
  /** Tick when current production cycle started. */
  productionStartTick?: number;
  teamColor: TeamColor;
}

// ─── Troop Definitions ──────────────────────────────────────────────────────

/** Definition for a troop type. */
export interface TroopDefinition {
  id: string;
  name: string;
  hp: number;
  attack: number;
  defense: number;
  speed: number;
  range: number;
  trainingCost: ResourceBundle;
  trainingTicks: number;
  trainingBuildingId: string;
  trainingBuildingMinLevel: number;
  spriteId: string;
}

/** A trained troop instance on a plot. */
export interface TroopInstance {
  id: string;
  definitionId: string;
  ownerId: string;
  plotId: string;
  position: TileCoord;
  currentHp: number;
  maxHp: number;
  teamColor: TeamColor;
  state: "idle" | "training" | "deployed" | "fighting" | "dead";
}

/** Training queue entry for a building. */
export interface TrainingQueueEntry {
  troopDefId: string;
  ticksRemaining: number;
}

/** A raid instance tracking an ongoing attack. */
export interface RaidInstance {
  id: string;
  attackerId: string;
  defenderId: string;
  attackerPlotId: string;
  defenderPlotId: string;
  attackerTroops: TroopInstance[];
  defenderTroops: TroopInstance[];
  ticksElapsed: number;
  maxTicks: number;
  result: RaidResult | null;
  active: boolean;
}

/** Result of a completed raid. */
export interface RaidResult {
  raidId: string;
  attackerWon: boolean;
  destructionPercent: number;
  lootStolen: ResourceBundle;
  attackerLosses: number;
  defenderLosses: number;
}

/** Shield applied after a raid. */
export interface ShieldState {
  active: boolean;
  expiresAtTick: number;
}

/** A player's personal plot of land. */
export interface Plot {
  id: string;
  /** Owner character ID. */
  ownerId: string;
  /** World position of top-left corner. */
  origin: TileCoord;
  /** Current size in tiles. */
  width: number;
  height: number;
  /** Building instance IDs on this plot. */
  buildingIds: string[];
  /** Total defense score (computed from defense buildings). */
  defenseScore: number;
  /** Total storage capacity. */
  storageCapacity: ResourceBundle;
  /** Currently stored resources. */
  storedResources: ResourceBundle;
}
