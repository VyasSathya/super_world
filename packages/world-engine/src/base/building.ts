import type {
  BuildingDefinition,
  BuildingInstance,
  TileCoord,
  TeamColor,
} from "@super-world/shared";

export const BUILDING_REGISTRY: Map<string, BuildingDefinition> = new Map();

// ─── Core ───────────────────────────────────────────────────────────────────

BUILDING_REGISTRY.set("hearth", {
  id: "hearth",
  name: "Hearth",
  description: "The heart of your settlement. Required before all other buildings.",
  category: "core",
  spriteAssetId: "Castle",
  size: { width: 3, height: 3 },
  maxLevel: 3,
  levels: [
    {
      level: 1,
      cost: { wood: 30, stone: 20 },
      buildTimeTicks: 200,
      hitPoints: 500,
      defenseValue: 5,
    },
    {
      level: 2,
      cost: { wood: 80, stone: 60, metal: 20 },
      buildTimeTicks: 600,
      hitPoints: 1000,
      defenseValue: 10,
    },
    {
      level: 3,
      cost: { wood: 200, stone: 150, metal: 60 },
      buildTimeTicks: 1200,
      hitPoints: 2000,
      defenseValue: 20,
    },
  ],
  prerequisites: [],
  unique: true,
});

// ─── Living ─────────────────────────────────────────────────────────────────

BUILDING_REGISTRY.set("homestead", {
  id: "homestead",
  name: "Homestead",
  description: "A cozy dwelling for your settlers.",
  category: "living",
  spriteAssetId: "House",
  size: { width: 2, height: 2 },
  maxLevel: 3,
  levels: [
    {
      level: 1,
      cost: { wood: 20, stone: 10 },
      buildTimeTicks: 100,
      hitPoints: 150,
      defenseValue: 0,
      populationCapacity: 2,
    },
    {
      level: 2,
      cost: { wood: 50, stone: 30 },
      buildTimeTicks: 300,
      hitPoints: 300,
      defenseValue: 0,
      populationCapacity: 4,
    },
    {
      level: 3,
      cost: { wood: 120, stone: 80, metal: 20 },
      buildTimeTicks: 600,
      hitPoints: 500,
      defenseValue: 0,
      populationCapacity: 6,
    },
  ],
  prerequisites: ["hearth"],
  unique: false,
});

// ─── Defense ────────────────────────────────────────────────────────────────

BUILDING_REGISTRY.set("watchtower", {
  id: "watchtower",
  name: "Watchtower",
  description: "A tall tower providing visibility and defense.",
  category: "defense",
  spriteAssetId: "Tower",
  size: { width: 2, height: 2 },
  maxLevel: 3,
  levels: [
    {
      level: 1,
      cost: { wood: 25, stone: 30 },
      buildTimeTicks: 150,
      hitPoints: 300,
      defenseValue: 15,
    },
    {
      level: 2,
      cost: { wood: 60, stone: 80, metal: 15 },
      buildTimeTicks: 400,
      hitPoints: 600,
      defenseValue: 30,
    },
    {
      level: 3,
      cost: { wood: 120, stone: 160, metal: 40 },
      buildTimeTicks: 800,
      hitPoints: 1000,
      defenseValue: 50,
    },
  ],
  prerequisites: ["hearth"],
  unique: false,
});

// ─── Military ───────────────────────────────────────────────────────────────

BUILDING_REGISTRY.set("archery_range", {
  id: "archery_range",
  name: "Archery Range",
  description: "Train archers to defend your settlement.",
  category: "military",
  spriteAssetId: "Archery",
  size: { width: 2, height: 2 },
  maxLevel: 3,
  levels: [
    {
      level: 1,
      cost: { wood: 30, stone: 15 },
      buildTimeTicks: 150,
      hitPoints: 200,
      defenseValue: 8,
    },
    {
      level: 2,
      cost: { wood: 70, stone: 40, metal: 10 },
      buildTimeTicks: 400,
      hitPoints: 400,
      defenseValue: 16,
    },
    {
      level: 3,
      cost: { wood: 150, stone: 90, metal: 30 },
      buildTimeTicks: 800,
      hitPoints: 650,
      defenseValue: 28,
    },
  ],
  prerequisites: ["hearth"],
  unique: false,
});

BUILDING_REGISTRY.set("barracks", {
  id: "barracks",
  name: "Barracks",
  description: "Quarter and train soldiers for battle.",
  category: "military",
  spriteAssetId: "Barracks",
  size: { width: 3, height: 2 },
  maxLevel: 3,
  levels: [
    {
      level: 1,
      cost: { wood: 40, stone: 30 },
      buildTimeTicks: 200,
      hitPoints: 350,
      defenseValue: 10,
    },
    {
      level: 2,
      cost: { wood: 100, stone: 70, metal: 20 },
      buildTimeTicks: 500,
      hitPoints: 700,
      defenseValue: 20,
    },
    {
      level: 3,
      cost: { wood: 200, stone: 150, metal: 50 },
      buildTimeTicks: 1000,
      hitPoints: 1200,
      defenseValue: 35,
    },
  ],
  prerequisites: ["hearth"],
  unique: false,
});

// ─── Social ─────────────────────────────────────────────────────────────────

BUILDING_REGISTRY.set("library", {
  id: "library",
  name: "Library",
  description: "A place of learning and research.",
  category: "social",
  spriteAssetId: "Monastery",
  size: { width: 2, height: 2 },
  maxLevel: 3,
  levels: [
    {
      level: 1,
      cost: { wood: 30, stone: 25 },
      buildTimeTicks: 150,
      hitPoints: 200,
      defenseValue: 0,
    },
    {
      level: 2,
      cost: { wood: 70, stone: 60, metal: 10 },
      buildTimeTicks: 400,
      hitPoints: 400,
      defenseValue: 0,
    },
    {
      level: 3,
      cost: { wood: 150, stone: 120, metal: 30 },
      buildTimeTicks: 800,
      hitPoints: 650,
      defenseValue: 0,
    },
  ],
  prerequisites: ["hearth"],
  unique: false,
});

BUILDING_REGISTRY.set("market_stall", {
  id: "market_stall",
  name: "Market Stall",
  description: "A place to trade goods with other settlers.",
  category: "social",
  spriteAssetId: "MarketStall",
  size: { width: 2, height: 1 },
  maxLevel: 3,
  levels: [
    {
      level: 1,
      cost: { wood: 15, stone: 5 },
      buildTimeTicks: 60,
      hitPoints: 80,
      defenseValue: 0,
    },
    {
      level: 2,
      cost: { wood: 40, stone: 15 },
      buildTimeTicks: 150,
      hitPoints: 160,
      defenseValue: 0,
    },
    {
      level: 3,
      cost: { wood: 90, stone: 40, metal: 10 },
      buildTimeTicks: 300,
      hitPoints: 280,
      defenseValue: 0,
    },
  ],
  prerequisites: ["hearth"],
  unique: false,
});

// ─── Production ─────────────────────────────────────────────────────────────

BUILDING_REGISTRY.set("farm", {
  id: "farm",
  name: "Farm",
  description: "Grow crops to feed your settlement.",
  category: "production",
  spriteAssetId: "Farm",
  size: { width: 2, height: 2 },
  maxLevel: 3,
  levels: [
    {
      level: 1,
      cost: { wood: 20, stone: 10 },
      buildTimeTicks: 100,
      hitPoints: 100,
      defenseValue: 0,
      productionPerCycle: { food: 5 },
      productionCycleTicks: 200,
    },
    {
      level: 2,
      cost: { wood: 50, stone: 25 },
      buildTimeTicks: 250,
      hitPoints: 200,
      defenseValue: 0,
      productionPerCycle: { food: 10 },
      productionCycleTicks: 180,
    },
    {
      level: 3,
      cost: { wood: 120, stone: 60, metal: 15 },
      buildTimeTicks: 500,
      hitPoints: 350,
      defenseValue: 0,
      productionPerCycle: { food: 18 },
      productionCycleTicks: 160,
    },
  ],
  prerequisites: ["hearth"],
  unique: false,
});

BUILDING_REGISTRY.set("mine", {
  id: "mine",
  name: "Mine",
  description: "Extract stone and metal from the earth.",
  category: "production",
  spriteAssetId: "Mine",
  size: { width: 2, height: 2 },
  maxLevel: 3,
  levels: [
    {
      level: 1,
      cost: { wood: 25, stone: 15 },
      buildTimeTicks: 120,
      hitPoints: 150,
      defenseValue: 0,
      productionPerCycle: { stone: 3, metal: 1 },
      productionCycleTicks: 240,
    },
    {
      level: 2,
      cost: { wood: 60, stone: 40, metal: 10 },
      buildTimeTicks: 350,
      hitPoints: 300,
      defenseValue: 0,
      productionPerCycle: { stone: 6, metal: 3 },
      productionCycleTicks: 220,
    },
    {
      level: 3,
      cost: { wood: 130, stone: 90, metal: 30 },
      buildTimeTicks: 700,
      hitPoints: 500,
      defenseValue: 0,
      productionPerCycle: { stone: 10, metal: 6 },
      productionCycleTicks: 200,
    },
  ],
  prerequisites: ["hearth"],
  unique: false,
});

BUILDING_REGISTRY.set("lumberyard", {
  id: "lumberyard",
  name: "Lumberyard",
  description: "Process timber into usable lumber.",
  category: "production",
  spriteAssetId: "Lumberyard",
  size: { width: 2, height: 2 },
  maxLevel: 3,
  levels: [
    {
      level: 1,
      cost: { wood: 15, stone: 10 },
      buildTimeTicks: 100,
      hitPoints: 120,
      defenseValue: 0,
      productionPerCycle: { wood: 5 },
      productionCycleTicks: 200,
    },
    {
      level: 2,
      cost: { wood: 40, stone: 25 },
      buildTimeTicks: 250,
      hitPoints: 240,
      defenseValue: 0,
      productionPerCycle: { wood: 10 },
      productionCycleTicks: 180,
    },
    {
      level: 3,
      cost: { wood: 100, stone: 60, metal: 15 },
      buildTimeTicks: 500,
      hitPoints: 400,
      defenseValue: 0,
      productionPerCycle: { wood: 18 },
      productionCycleTicks: 160,
    },
  ],
  prerequisites: ["hearth"],
  unique: false,
});

// ─── Storage ────────────────────────────────────────────────────────────────

BUILDING_REGISTRY.set("silo", {
  id: "silo",
  name: "Silo",
  description: "Store food to keep your settlement fed.",
  category: "storage",
  spriteAssetId: "Silo",
  size: { width: 2, height: 2 },
  maxLevel: 3,
  levels: [
    {
      level: 1,
      cost: { wood: 20, stone: 15 },
      buildTimeTicks: 80,
      hitPoints: 120,
      defenseValue: 0,
      storageCapacity: { food: 100 },
    },
    {
      level: 2,
      cost: { wood: 50, stone: 35 },
      buildTimeTicks: 200,
      hitPoints: 240,
      defenseValue: 0,
      storageCapacity: { food: 250 },
    },
    {
      level: 3,
      cost: { wood: 110, stone: 80, metal: 15 },
      buildTimeTicks: 400,
      hitPoints: 400,
      defenseValue: 0,
      storageCapacity: { food: 500 },
    },
  ],
  prerequisites: ["hearth"],
  unique: false,
});

BUILDING_REGISTRY.set("warehouse", {
  id: "warehouse",
  name: "Warehouse",
  description: "A general storage facility for all resources.",
  category: "storage",
  spriteAssetId: "Warehouse",
  size: { width: 2, height: 2 },
  maxLevel: 3,
  levels: [
    {
      level: 1,
      cost: { wood: 25, stone: 20 },
      buildTimeTicks: 100,
      hitPoints: 150,
      defenseValue: 0,
      storageCapacity: { wood: 50, stone: 50, metal: 30, food: 30 },
    },
    {
      level: 2,
      cost: { wood: 60, stone: 45, metal: 10 },
      buildTimeTicks: 280,
      hitPoints: 300,
      defenseValue: 0,
      storageCapacity: { wood: 120, stone: 120, metal: 70, food: 70 },
    },
    {
      level: 3,
      cost: { wood: 140, stone: 100, metal: 30 },
      buildTimeTicks: 550,
      hitPoints: 500,
      defenseValue: 0,
      storageCapacity: { wood: 250, stone: 250, metal: 150, food: 150 },
    },
  ],
  prerequisites: ["hearth"],
  unique: false,
});

// ─── Crafting ───────────────────────────────────────────────────────────────

BUILDING_REGISTRY.set("workshop", {
  id: "workshop",
  name: "Workshop",
  description: "A general-purpose crafting station.",
  category: "crafting",
  spriteAssetId: "Workshop",
  size: { width: 2, height: 2 },
  maxLevel: 3,
  levels: [
    {
      level: 1,
      cost: { wood: 25, stone: 15 },
      buildTimeTicks: 120,
      hitPoints: 150,
      defenseValue: 0,
    },
    {
      level: 2,
      cost: { wood: 60, stone: 40, metal: 10 },
      buildTimeTicks: 300,
      hitPoints: 300,
      defenseValue: 0,
    },
    {
      level: 3,
      cost: { wood: 130, stone: 90, metal: 25 },
      buildTimeTicks: 600,
      hitPoints: 500,
      defenseValue: 0,
    },
  ],
  prerequisites: ["hearth"],
  unique: false,
});

BUILDING_REGISTRY.set("forge", {
  id: "forge",
  name: "Forge",
  description: "Smelt ores and craft metal equipment.",
  category: "crafting",
  spriteAssetId: "Forge",
  size: { width: 2, height: 2 },
  maxLevel: 3,
  levels: [
    {
      level: 1,
      cost: { wood: 20, stone: 25, metal: 10 },
      buildTimeTicks: 150,
      hitPoints: 200,
      defenseValue: 0,
    },
    {
      level: 2,
      cost: { wood: 50, stone: 60, metal: 25 },
      buildTimeTicks: 400,
      hitPoints: 400,
      defenseValue: 0,
    },
    {
      level: 3,
      cost: { wood: 110, stone: 130, metal: 60 },
      buildTimeTicks: 800,
      hitPoints: 650,
      defenseValue: 0,
    },
  ],
  prerequisites: ["workshop"],
  unique: false,
});

BUILDING_REGISTRY.set("kitchen", {
  id: "kitchen",
  name: "Kitchen",
  description: "Cook food into meals for your settlers.",
  category: "crafting",
  spriteAssetId: "Kitchen",
  size: { width: 2, height: 2 },
  maxLevel: 3,
  levels: [
    {
      level: 1,
      cost: { wood: 20, stone: 15 },
      buildTimeTicks: 100,
      hitPoints: 120,
      defenseValue: 0,
    },
    {
      level: 2,
      cost: { wood: 50, stone: 35, metal: 10 },
      buildTimeTicks: 250,
      hitPoints: 250,
      defenseValue: 0,
    },
    {
      level: 3,
      cost: { wood: 110, stone: 80, metal: 25 },
      buildTimeTicks: 500,
      hitPoints: 420,
      defenseValue: 0,
    },
  ],
  prerequisites: ["hearth"],
  unique: false,
});

// ─── Helper functions ───────────────────────────────────────────────────────

let buildingInstanceCounter = 0;

export function createBuildingInstance(
  definitionId: string,
  ownerId: string,
  plotId: string,
  position: TileCoord,
  teamColor: TeamColor,
): BuildingInstance | null {
  const def = BUILDING_REGISTRY.get(definitionId);
  if (!def) return null;

  const level1 = def.levels[0];
  if (!level1) return null;

  buildingInstanceCounter++;
  return {
    id: `building_${buildingInstanceCounter}`,
    definitionId,
    ownerId,
    plotId,
    position: { col: position.col, row: position.row },
    level: 1,
    hitPoints: level1.hitPoints,
    constructionProgress: 0,
    constructed: false,
    teamColor,
  };
}

export function getBuildingDefinition(id: string): BuildingDefinition | undefined {
  return BUILDING_REGISTRY.get(id);
}
