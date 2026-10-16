// ─── Simulation ─────────────────────────────────────────────────────────────

/** Server simulation ticks per second. */
export const TICK_RATE = 20;

/** Milliseconds per tick. */
export const TICK_MS = 1000 / TICK_RATE;

/** In-game minutes per real second. */
export const GAME_MINUTES_PER_REAL_SECOND = 1;

/** In-game hours per real minute. */
export const GAME_HOURS_PER_REAL_MINUTE = 1;

/** Total in-game minutes in one game day. */
export const GAME_DAY_MINUTES = 24 * 60;

// ─── Vision & Perception ────────────────────────────────────────────────────

/** Radius (in tiles) that an agent can perceive. */
export const VISION_RADIUS = 4;

/** Max entities an agent processes per perception cycle. */
export const ATTENTION_BANDWIDTH = 3;

// ─── Memory & Cognition ─────────────────────────────────────────────────────

/** Exponential decay factor for memory recency (applied per tick). */
export const RECENCY_DECAY = 0.99;

/** Importance accumulator threshold to trigger reflection. */
export const IMPORTANCE_TRIGGER = 150;

/** Number of focal points generated per reflection. */
export const REFLECTION_FOCAL_POINTS = 3;

/** Number of memories retrieved per focal point during reflection. */
export const REFLECTION_MEMORIES_PER_FOCAL = 5;

/** Top K memories returned by retrieval. */
export const RETRIEVAL_TOP_K = 10;

/** Default importance weights for retrieval scoring. */
export const RETRIEVAL_WEIGHTS = {
  recency: 1.0,
  importance: 1.0,
  relevance: 1.0,
} as const;

/** Base importance scores for common event types (skip LLM). */
export const RULE_BASED_IMPORTANCE: Record<string, number> = {
  idle: 1,
  walking: 1,
  sleeping: 1,
  eating: 2,
  gathering: 3,
  building: 3,
  crafting: 4,
  trading: 5,
  conversation: 5,
  fighting: 7,
  raid: 8,
  reflection: 8,
  player_instruction: 9,
};

/** Conversation cooldown in ticks between the same pair of agents. */
export const CONVERSATION_COOLDOWN_TICKS = 20 * 60 * 5; // 5 real minutes

// ─── Cognition Scheduling ───────────────────────────────────────────────────

/** Ticks between medium cognition updates (perceive + retrieve + act). */
export const COGNITION_MEDIUM_INTERVAL_TICKS = 20 * 10; // 10 seconds

/** Ticks between full cognition updates (includes planning/reflection). */
export const COGNITION_FULL_INTERVAL_TICKS = 20 * 60; // 60 seconds

// ─── Plot & Building ────────────────────────────────────────────────────────

/** Initial plot size in tiles. */
export const PLOT_INITIAL_WIDTH = 16;
export const PLOT_INITIAL_HEIGHT = 16;

/** Maximum plot size in tiles. */
export const PLOT_MAX_WIDTH = 32;
export const PLOT_MAX_HEIGHT = 32;

/** Max concurrent constructions per plot (limited by workshops). */
export const MAX_CONCURRENT_BUILDS = 1;

// ─── Combat ─────────────────────────────────────────────────────────────────

/** Base damage formula multiplier. */
export const COMBAT_DAMAGE_MULTIPLIER = 1.5;

/** Defense damage reduction factor. */
export const COMBAT_DEFENSE_FACTOR = 0.5;

/** Minimum damage per hit. */
export const COMBAT_MIN_DAMAGE = 1;

/** Ticks between combat rounds for the same attacker. */
export const COMBAT_COOLDOWN_TICKS = 20; // 1 second

// ─── Economy ────────────────────────────────────────────────────────────────

/** Market price elasticity (how much supply affects price). */
export const MARKET_ELASTICITY = 0.1;

/** Market supply recovery rate per tick. */
export const MARKET_SUPPLY_RECOVERY = 0.01;

/** Default trade offer expiry in ticks. */
export const TRADE_OFFER_EXPIRY_TICKS = 20 * 60 * 10; // 10 real minutes

// ─── Skills ─────────────────────────────────────────────────────────────────

/** XP required per level: level N requires BASE * N^EXPONENT XP. */
export const SKILL_XP_BASE = 100;
export const SKILL_XP_EXPONENT = 1.5;

/** Maximum skill level. */
export const SKILL_MAX_LEVEL = 50;

// ─── Networking ─────────────────────────────────────────────────────────────

/** Default WebSocket port. */
export const DEFAULT_WS_PORT = 8081;

/** Default HTTP port. */
export const DEFAULT_HTTP_PORT = 8080;

/** Heartbeat interval in ms. */
export const HEARTBEAT_INTERVAL_MS = 30_000;

/** Session timeout in ms (no heartbeat). */
export const SESSION_TIMEOUT_MS = 90_000;

/** Max sessions in LRU cache. */
export const MAX_SESSIONS = 1000;

// ─── Adjacency Bonuses ──────────────────────────────────────────────────────

/** Adjacency bonus definitions: [buildingA, buildingB] -> bonus description. */
export const ADJACENCY_BONUSES: Array<{
  buildingA: string;
  buildingB: string;
  bonusType: "craft_speed" | "storage" | "production" | "defense";
  bonusMultiplier: number;
}> = [
  { buildingA: "workshop", buildingB: "forge", bonusType: "craft_speed", bonusMultiplier: 0.2 },
  { buildingA: "farm", buildingB: "silo", bonusType: "storage", bonusMultiplier: 0.1 },
  { buildingA: "barracks", buildingB: "archery_range", bonusType: "defense", bonusMultiplier: 0.15 },
  { buildingA: "library", buildingB: "monastery", bonusType: "production", bonusMultiplier: 0.1 },
  { buildingA: "mine", buildingB: "forge", bonusType: "production", bonusMultiplier: 0.15 },
];

// ─── Spawning ───────────────────────────────────────────────────────────────

/** Default resource node respawn time in ticks. */
export const RESOURCE_RESPAWN_TICKS = 20 * 60 * 3; // 3 real minutes

/** Default NPC respawn time in ticks. */
export const NPC_RESPAWN_TICKS = 20 * 60 * 5; // 5 real minutes
