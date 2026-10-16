/** Character stats. */
export interface CharacterStats {
  maxHp: number;
  currentHp: number;
  attack: number;
  defense: number;
  speed: number;
  /** Gathering efficiency multiplier. */
  gatherRate: number;
  /** Crafting speed multiplier. */
  craftRate: number;
  /** Build speed multiplier. */
  buildRate: number;
}

/** Skill categories. */
export type SkillType =
  | "woodcutting"
  | "mining"
  | "farming"
  | "cooking"
  | "smithing"
  | "combat"
  | "building"
  | "trading"
  | "exploration"
  | "magic";

/** A character's skill with XP and level. */
export interface Skill {
  type: SkillType;
  level: number;
  currentXp: number;
  /** XP needed for next level. */
  xpToNextLevel: number;
}

/** A single slot in the inventory. */
export interface InventorySlot {
  itemId: string;
  quantity: number;
}

/** Character inventory. */
export interface Inventory {
  slots: InventorySlot[];
  maxSlots: number;
}

/** Result of a combat encounter. */
export interface CombatResult {
  attackerId: string;
  defenderId: string;
  damageDealt: number;
  /** Whether the defender was knocked out. */
  defenderDefeated: boolean;
  /** Resources dropped/stolen on defeat. */
  loot?: Record<string, number>;
}
