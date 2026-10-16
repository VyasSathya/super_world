import type { ResourceBundle } from "@super-world/shared";

export interface ItemDefinition {
  id: string;
  name: string;
  description: string;
  stackable: boolean;
  maxStack: number;
  /** Resource value if this item can be broken down. */
  resourceValue?: ResourceBundle;
}

export class ItemRegistry {
  private items: Map<string, ItemDefinition> = new Map();

  register(def: ItemDefinition): void {
    this.items.set(def.id, def);
  }

  get(id: string): ItemDefinition | undefined {
    return this.items.get(id);
  }

  getAll(): ItemDefinition[] {
    return Array.from(this.items.values());
  }
}

export const ITEM_REGISTRY = new ItemRegistry();

// Register default items
ITEM_REGISTRY.register({
  id: "wooden_sword",
  name: "Wooden Sword",
  description: "A simple sword carved from wood. Better than nothing.",
  stackable: false,
  maxStack: 1,
  resourceValue: { wood: 5 },
});

ITEM_REGISTRY.register({
  id: "stone_pickaxe",
  name: "Stone Pickaxe",
  description: "A sturdy pickaxe for mining stone and ore.",
  stackable: false,
  maxStack: 1,
  resourceValue: { stone: 3, wood: 2 },
});

ITEM_REGISTRY.register({
  id: "fishing_rod",
  name: "Fishing Rod",
  description: "A basic fishing rod for catching fish.",
  stackable: false,
  maxStack: 1,
  resourceValue: { wood: 3 },
});

ITEM_REGISTRY.register({
  id: "enchanted_gem",
  name: "Enchanted Gem",
  description: "A shimmering gem pulsing with arcane energy.",
  stackable: true,
  maxStack: 10,
  resourceValue: { arcana: 5, stardust: 2 },
});

ITEM_REGISTRY.register({
  id: "rare_herb",
  name: "Rare Herb",
  description: "A medicinal herb found only in remote areas.",
  stackable: true,
  maxStack: 20,
  resourceValue: { essence: 3 },
});

ITEM_REGISTRY.register({
  id: "iron_sword",
  name: "Iron Sword",
  description: "A well-forged iron blade.",
  stackable: false,
  maxStack: 1,
  resourceValue: { metal: 5, wood: 2 },
});

ITEM_REGISTRY.register({
  id: "bread",
  name: "Bread",
  description: "A loaf of freshly baked bread. Restores health.",
  stackable: true,
  maxStack: 20,
  resourceValue: { food: 2 },
});

ITEM_REGISTRY.register({
  id: "raw_fish",
  name: "Raw Fish",
  description: "A freshly caught fish. Can be cooked.",
  stackable: true,
  maxStack: 20,
  resourceValue: { food: 1 },
});

ITEM_REGISTRY.register({
  id: "wood_plank",
  name: "Wood Plank",
  description: "Processed lumber ready for construction.",
  stackable: true,
  maxStack: 50,
  resourceValue: { wood: 2 },
});

ITEM_REGISTRY.register({
  id: "stone_brick",
  name: "Stone Brick",
  description: "A carved stone brick for building.",
  stackable: true,
  maxStack: 50,
  resourceValue: { stone: 2 },
});
