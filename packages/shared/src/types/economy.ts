/** All resource types in the game economy. */
export type ResourceType =
  | "coin"
  | "essence"
  | "arcana"
  | "stardust"
  | "wood"
  | "stone"
  | "metal"
  | "food";

/** A bundle of resources — used for costs, storage, production, etc. */
export type ResourceBundle = Partial<Record<ResourceType, number>>;

/** A crafting recipe. */
export interface Recipe {
  id: string;
  name: string;
  description: string;
  /** Input resources consumed. */
  inputs: ResourceBundle;
  /** Output resources/items produced. */
  outputs: ResourceBundle;
  /** Crafting time in ticks. */
  craftTimeTicks: number;
  /** Required building to craft at (building definition ID). */
  requiredBuildingId?: string;
  /** Minimum skill level required (skill type -> level). */
  requiredSkills?: Record<string, number>;
  /** XP granted on completion (skill type -> xp amount). */
  xpGrants?: Record<string, number>;
}

/** A trade offer between two agents. */
export interface TradeOffer {
  id: string;
  /** Offering agent's character ID. */
  sellerId: string;
  /** Accepting agent's character ID (null if open offer). */
  buyerId: string | null;
  /** What the seller is offering. */
  offering: ResourceBundle;
  /** What the seller wants in return. */
  requesting: ResourceBundle;
  /** Tick when this offer was created. */
  createdAt: number;
  /** Tick when this offer expires. */
  expiresAt: number;
  /** Whether the offer has been accepted/cancelled. */
  status: "open" | "accepted" | "cancelled" | "expired";
}

/** NPC market price for a resource. */
export interface MarketPrice {
  resourceType: ResourceType;
  /** Current buy price (player pays to buy from market). */
  buyPrice: number;
  /** Current sell price (player receives when selling to market). */
  sellPrice: number;
  /** Current supply level (affects pricing). */
  supply: number;
  /** Base price before supply/demand adjustment. */
  basePrice: number;
}
