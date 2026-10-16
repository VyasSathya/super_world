/** Memory types in the agent's memory stream. */
export type MemoryType =
  | "observation"
  | "reflection"
  | "plan"
  | "conversation"
  | "characteristic"
  | "player_instruction";

/**
 * A concept node in the memory stream — Subject-Predicate-Object triple
 * with embedding and importance score (from Generative Agents).
 */
export interface ConceptNode {
  id: string;
  /** Subject of the memory (who). */
  subject: string;
  /** Predicate (action/relation). */
  predicate: string;
  /** Object (target/what). */
  object: string;
  /** Full natural-language description. */
  description: string;
  type: MemoryType;
  /** Importance score 1-10 (set by LLM or rule-based). */
  importance: number;
  /** Embedding vector (Float32Array serialized). */
  embedding: number[] | null;
  /** Tick when this memory was created. */
  createdAt: number;
  /** Tick when last accessed (for recency decay). */
  lastAccessedAt: number;
  /** Pointer depth — reflections point to source memories. */
  depth: number;
  /** IDs of source memories (for reflections). */
  sourceIds: string[];
  /** Whether this node has been importance-scored. */
  scored: boolean;
  /** Expiry tick — plans expire, observations don't. */
  expiresAt?: number;
}

/** A single step in an agent's plan. */
export interface AgentPlan {
  id: string;
  description: string;
  /** Target location address, e.g. "Town Center:Market Square". */
  locationTarget?: string;
  /** Target tile coordinate. */
  tileTarget?: { col: number; row: number };
  /** Expected duration in game-minutes. */
  durationMinutes: number;
  /** Start game-time for this plan step. */
  startTime: number;
  /** Whether this step is completed. */
  completed: boolean;
  /** Emoji representing this activity. */
  emoji?: string;
}

/** Agent personality archetype hints for initial plan generation. */
export type ArchetypeHint =
  | "builder"
  | "explorer"
  | "warrior"
  | "merchant"
  | "scholar"
  | "social"
  | "hermit";

/** How much the agent acts on its own vs following player commands. */
export type AutonomyLevel =
  | "full_auto"
  | "guided"
  | "directed"
  | "manual";

/** Static profile defining an agent's personality and background. */
export interface AgentProfile {
  id: string;
  name: string;
  /** One-paragraph backstory. */
  backstory: string;
  /** Personality traits (e.g. ["curious", "cautious", "friendly"]). */
  traits: string[];
  archetype: ArchetypeHint;
  autonomy: AutonomyLevel;
  /** Player-set high-level goals (e.g. "become the richest merchant"). */
  goals: string[];
  /** Living preferences and daily routine hints. */
  lifestyle: string;
}

/** Mutable cognitive state for a running agent. */
export interface AgentCognitiveState {
  /** Current daily plan steps. */
  dailyPlan: AgentPlan[];
  /** Current hourly/short-term plan steps. */
  hourlyPlan: AgentPlan[];
  /** Index into hourlyPlan for current activity. */
  currentPlanIndex: number;
  /** Current action description (e.g. "walking to market"). */
  currentAction: string;
  /** Current location address path. */
  currentAddress: string[];
  /** Current emoji representing activity. */
  currentEmoji: string;
  /** Importance accumulator for reflection trigger. */
  importanceAccumulator: number;
  /** Tick of last reflection. */
  lastReflectionTick: number;
  /** Tick of last plan generation. */
  lastPlanTick: number;
  /** Agent IDs with conversation cooldown (agentId -> cooldown expiry tick). */
  conversationCooldowns: Record<string, number>;
  /** Whether the agent is currently in a conversation. */
  inConversation: boolean;
  /** Current conversation partner ID. */
  conversationPartnerId?: string;
}

/** Full agent state combining profile + cognitive state. */
export interface AgentState {
  profile: AgentProfile;
  cognitive: AgentCognitiveState;
  /** Associated character entity ID in the world. */
  characterId: string;
}

/** Result from memory retrieval with scores. */
export interface RetrievalResult {
  node: ConceptNode;
  /** Combined score (recency * w1 + importance * w2 + relevance * w3). */
  score: number;
  recencyScore: number;
  importanceScore: number;
  relevanceScore: number;
}
