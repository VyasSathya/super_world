// Types
export type {
  Vec2,
  TileCoord,
  Tile,
  TerrainType,
  WorldMap,
  MapLayer,
  Zone,
  ZoneType,
  Entity,
  EntityType,
  WorldState,
  TeamColor,
  SpawnPoint,
} from "./types/world.js";

export type {
  ConceptNode,
  MemoryType,
  AgentPlan,
  AgentProfile,
  ArchetypeHint,
  AutonomyLevel,
  AgentState,
  AgentCognitiveState,
  RetrievalResult,
} from "./types/agent.js";

export type {
  BuildingCategory,
  BuildingDefinition,
  BuildingLevelDef,
  BuildingInstance,
  Plot,
  TroopDefinition,
  TroopInstance,
  TrainingQueueEntry,
  RaidInstance,
  RaidResult,
  ShieldState,
} from "./types/base.js";

export type {
  ResourceType,
  ResourceBundle,
  Recipe,
  TradeOffer,
  MarketPrice,
} from "./types/economy.js";

export type {
  CharacterStats,
  Skill,
  SkillType,
  Inventory,
  InventorySlot,
  CombatResult,
} from "./types/game.js";

export type {
  ClientMessage,
  ServerMessage,
  PlayerCommandMessage,
  PlayerMoveMessage,
  PlayerInteractMessage,
  PlayerChatMessage,
  PlayerBuildMessage,
  PlayerUpgradeMessage,
  PlayerDemolishMessage,
  AuthMessage,
  PingMessage,
  WorldStateDeltaMessage,
  CharacterActionMessage,
  ConversationUpdateMessage,
  NotificationMessage,
  WelcomeBackMessage,
  AuthResultMessage,
  PongMessage,
  BuildingUpdateMessage,
  PlotUpdateMessage,
  PlayerTrainMessage,
  PlayerRaidMessage,
  PlayerTradeCreateMessage,
  PlayerTradeAcceptMessage,
  PlayerTradeCancelMessage,
  AllianceCreateMessage,
  AllianceInviteMessage,
  AllianceJoinMessage,
  AllianceLeaveMessage,
  TroopUpdateMessage,
  RaidUpdateMessage,
  RaidResultMessage,
  TradeListMessage,
  ChatBubbleMessage,
  AllianceUpdateMessage,
  EntityDelta,
  GameEvent,
} from "./types/protocol.js";

export type {
  Player,
  ChannelLink,
  ChannelType,
  Session,
} from "./types/player.js";

// Constants
export * from "./constants.js";
