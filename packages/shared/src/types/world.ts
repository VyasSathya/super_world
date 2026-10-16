/** 2D vector for positions, velocities, etc. */
export interface Vec2 {
  x: number;
  y: number;
}

/** Tile coordinate (integer grid position). */
export interface TileCoord {
  col: number;
  row: number;
}

/** Terrain types matching the Tiny Swords tilemap variants. */
export type TerrainType =
  | "grass"
  | "dirt"
  | "sand"
  | "stone"
  | "water"
  | "deep_water"
  | "forest_floor"
  | "cave"
  | "road";

/** A single tile in the world grid. */
export interface Tile {
  terrain: TerrainType;
  walkable: boolean;
  /** Hierarchical address, e.g. ["Town Center", "Market Square", "Baker's Stall"] */
  address: string[];
  /** Event IDs that trigger when stepped on. */
  events: string[];
  /** Entity IDs currently occupying this tile. */
  occupants: string[];
  /** Building instance ID if a building occupies this tile. */
  buildingId?: string;
  /** Resource node ID if present. */
  resourceNodeId?: string;
}

/** A named layer in the tile map. */
export interface MapLayer {
  name: string;
  width: number;
  height: number;
  /** Flat array of tile indices, row-major. */
  data: number[];
}

/** Zone types in the world. */
export type ZoneType =
  | "town_center"
  | "residential"
  | "farmland"
  | "forest"
  | "mountains"
  | "wilderness"
  | "ruins";

/** A named region of the world map. */
export interface Zone {
  id: string;
  name: string;
  type: ZoneType;
  /** Top-left corner of the zone bounding box. */
  origin: TileCoord;
  width: number;
  height: number;
  /** Danger level 0-10. */
  dangerLevel: number;
}

/** All entity types in the game world. */
export type EntityType =
  | "character"
  | "npc"
  | "item"
  | "resource_node"
  | "building"
  | "projectile"
  | "decoration";

/** Base entity — everything in the world. */
export interface Entity {
  id: string;
  type: EntityType;
  position: TileCoord;
  /** Display name. */
  name: string;
  /** Whether this entity blocks movement. */
  blocking: boolean;
  /** Sprite identifier for the client (e.g. "Blue/Warrior"). */
  spriteId: string;
  /** Current animation state (e.g. "idle", "run", "attack"). */
  animationState: string;
  /** Team color for units/buildings. */
  teamColor?: TeamColor;
}

/** Team colors matching the Tiny Swords asset pack. */
export type TeamColor = "blue" | "red" | "black" | "yellow" | "purple";

/** The full world map definition. */
export interface WorldMap {
  width: number;
  height: number;
  /** 2D grid of tiles, accessed as tiles[row][col]. */
  tiles: Tile[][];
  zones: Zone[];
  /** Spawn points for various entity types. */
  spawnPoints: SpawnPoint[];
}

/** A spawn point in the world. */
export interface SpawnPoint {
  id: string;
  position: TileCoord;
  entityType: EntityType;
  /** Template/archetype to spawn. */
  templateId: string;
  /** Respawn cooldown in ticks. */
  respawnTicks: number;
  /** Current cooldown remaining. */
  cooldownRemaining: number;
}

/** Top-level world state — everything the server tracks. */
export interface WorldState {
  tick: number;
  /** Game time (in-game hours, 0-23). */
  gameTime: number;
  /** Game day counter. */
  gameDay: number;
  map: WorldMap;
  entities: Map<string, Entity>;
  /** Active world events. */
  activeEvents: string[];
}
