import type { TileCoord } from "@super-world/shared";

export type NPCBehavior = "stationary" | "patrol" | "wander" | "follow";

export interface NPCDefinition {
  id: string;
  name: string;
  behavior: NPCBehavior;
  dialogLines: string[];
  /** Items for sale (if shopkeeper). */
  shopInventory?: Array<{ itemId: string; price: number }>;
  /** Patrol waypoints (if patrol behavior). */
  patrolPoints?: TileCoord[];
  spriteId: string;
}

export const NPC_ARCHETYPES: Record<string, NPCDefinition> = {
  shopkeeper: {
    id: "shopkeeper",
    name: "Shopkeeper",
    behavior: "stationary",
    dialogLines: [
      "Welcome to my shop! Take a look around.",
      "Finest goods in town!",
      "Come back anytime!",
    ],
    shopInventory: [
      { itemId: "wooden_sword", price: 50 },
      { itemId: "stone_pickaxe", price: 75 },
      { itemId: "fishing_rod", price: 60 },
    ],
    spriteId: "NPC/Shopkeeper",
  },
  guard: {
    id: "guard",
    name: "Town Guard",
    behavior: "patrol",
    dialogLines: [
      "Halt! State your business.",
      "Keep the peace, traveler.",
      "Nothing gets past me.",
    ],
    patrolPoints: [],
    spriteId: "NPC/Guard",
  },
  merchant: {
    id: "merchant",
    name: "Traveling Merchant",
    behavior: "wander",
    dialogLines: [
      "Rare wares from distant lands!",
      "I've traveled far to bring you these goods.",
      "Care to trade?",
    ],
    shopInventory: [
      { itemId: "enchanted_gem", price: 200 },
      { itemId: "rare_herb", price: 120 },
    ],
    spriteId: "NPC/Merchant",
  },
};
