import type { TileCoord } from "./world.js";

// ─── Client → Server Messages ───────────────────────────────────────────────

export interface PlayerCommandMessage {
  type: "player_command";
  /** Free-text command from the player (e.g. "build a farm", "go explore"). */
  text: string;
  sessionId: string;
}

export interface PlayerMoveMessage {
  type: "player_move";
  /** Direct movement input. */
  direction: "north" | "south" | "east" | "west";
  sessionId: string;
}

export interface PlayerInteractMessage {
  type: "player_interact";
  /** Entity ID to interact with. */
  targetId: string;
  sessionId: string;
}

export interface PlayerChatMessage {
  type: "player_chat";
  /** Chat message visible to nearby characters. */
  message: string;
  sessionId: string;
}

export interface AuthMessage {
  type: "auth";
  /** JWT token for authentication. */
  token: string;
  /** Channel this connection came from. */
  channel: string;
  /** External ID from the channel (e.g. Telegram user ID). */
  externalId: string;
}

export interface PingMessage {
  type: "ping";
  timestamp: number;
}

export interface PlayerBuildMessage {
  type: "player_build";
  buildingDefId: string;
  position: TileCoord;
  sessionId: string;
}

export interface PlayerUpgradeMessage {
  type: "player_upgrade";
  buildingId: string;
  sessionId: string;
}

export interface PlayerDemolishMessage {
  type: "player_demolish";
  buildingId: string;
  sessionId: string;
}

export interface PlayerTrainMessage {
  type: "player_train";
  troopDefId: string;
  buildingId: string;
  sessionId: string;
}

export interface PlayerRaidMessage {
  type: "player_raid";
  targetPlotId: string;
  troopIds: string[];
  sessionId: string;
}

export interface PlayerTradeCreateMessage {
  type: "player_trade_create";
  offering: Record<string, number>;
  requesting: Record<string, number>;
  sessionId: string;
}

export interface PlayerTradeAcceptMessage {
  type: "player_trade_accept";
  offerId: string;
  sessionId: string;
}

export interface PlayerTradeCancelMessage {
  type: "player_trade_cancel";
  offerId: string;
  sessionId: string;
}

export interface AllianceCreateMessage {
  type: "alliance_create";
  name: string;
  sessionId: string;
}

export interface AllianceInviteMessage {
  type: "alliance_invite";
  targetCharacterId: string;
  sessionId: string;
}

export interface AllianceJoinMessage {
  type: "alliance_join";
  allianceId: string;
  sessionId: string;
}

export interface AllianceLeaveMessage {
  type: "alliance_leave";
  sessionId: string;
}

/** Union of all client-to-server messages. */
export type ClientMessage =
  | PlayerCommandMessage
  | PlayerMoveMessage
  | PlayerInteractMessage
  | PlayerChatMessage
  | PlayerBuildMessage
  | PlayerUpgradeMessage
  | PlayerDemolishMessage
  | PlayerTrainMessage
  | PlayerRaidMessage
  | PlayerTradeCreateMessage
  | PlayerTradeAcceptMessage
  | PlayerTradeCancelMessage
  | AllianceCreateMessage
  | AllianceInviteMessage
  | AllianceJoinMessage
  | AllianceLeaveMessage
  | AuthMessage
  | PingMessage;

// ─── Server → Client Messages ───────────────────────────────────────────────

/** A delta describing changes to a single entity. */
export interface EntityDelta {
  id: string;
  /** "add" for new entities, "update" for changes, "remove" for despawned. */
  action: "add" | "update" | "remove";
  /** Partial entity data (only changed fields). */
  data?: Record<string, unknown>;
}

/** A game event notification. */
export interface GameEvent {
  id: string;
  type: string;
  description: string;
  position?: TileCoord;
  tick: number;
  /** Relevant entity IDs. */
  involvedEntities?: string[];
}

export interface WorldStateDeltaMessage {
  type: "world_state_delta";
  tick: number;
  gameTime: number;
  gameDay: number;
  entities: EntityDelta[];
  events: GameEvent[];
}

export interface CharacterActionMessage {
  type: "character_action";
  characterId: string;
  action: string;
  position: TileCoord;
  animation: string;
  emoji?: string;
  speechBubble?: string;
}

export interface ConversationUpdateMessage {
  type: "conversation_update";
  participants: string[];
  messages: Array<{
    speakerId: string;
    text: string;
    tick: number;
  }>;
  ended: boolean;
}

export interface NotificationMessage {
  type: "notification";
  category: "info" | "warning" | "quest" | "combat" | "social" | "economy";
  text: string;
  tick: number;
}

export interface WelcomeBackMessage {
  type: "welcome_back";
  characterId: string;
  /** Summary of what happened while the player was away. */
  summary: string;
  /** Key events that occurred. */
  highlights: GameEvent[];
  /** Time away in real seconds. */
  timeAway: number;
}

export interface AuthResultMessage {
  type: "auth_result";
  success: boolean;
  characterId?: string;
  error?: string;
}

export interface PongMessage {
  type: "pong";
  timestamp: number;
  serverTime: number;
}

export interface BuildingUpdateMessage {
  type: "building_update";
  buildingId: string;
  definitionId: string;
  position: TileCoord;
  progress: number;
  constructed: boolean;
  level: number;
}

export interface PlotUpdateMessage {
  type: "plot_update";
  plotId: string;
  storedResources: Record<string, number>;
  defenseScore: number;
}

export interface TroopUpdateMessage {
  type: "troop_update";
  troops: Array<{
    id: string;
    definitionId: string;
    position: TileCoord;
    currentHp: number;
    maxHp: number;
    state: string;
    teamColor: string;
  }>;
}

export interface RaidUpdateMessage {
  type: "raid_update";
  raidId: string;
  ticksElapsed: number;
  attackerTroops: Array<{ id: string; hp: number; position: TileCoord }>;
  defenderTroops: Array<{ id: string; hp: number; position: TileCoord }>;
}

export interface RaidResultMessage {
  type: "raid_result";
  raidId: string;
  attackerWon: boolean;
  destructionPercent: number;
  lootStolen: Record<string, number>;
  attackerLosses: number;
  defenderLosses: number;
}

export interface TradeListMessage {
  type: "trade_list";
  offers: Array<{
    id: string;
    sellerId: string;
    sellerName: string;
    offering: Record<string, number>;
    requesting: Record<string, number>;
    status: string;
  }>;
}

export interface ChatBubbleMessage {
  type: "chat_bubble";
  characterId: string;
  message: string;
}

export interface AllianceUpdateMessage {
  type: "alliance_update";
  alliance: {
    id: string;
    name: string;
    leaderId: string;
    memberIds: string[];
    pendingInvites: string[];
  } | null;
}

/** Union of all server-to-client messages. */
export type ServerMessage =
  | WorldStateDeltaMessage
  | CharacterActionMessage
  | ConversationUpdateMessage
  | NotificationMessage
  | WelcomeBackMessage
  | AuthResultMessage
  | PongMessage
  | BuildingUpdateMessage
  | PlotUpdateMessage
  | TroopUpdateMessage
  | RaidUpdateMessage
  | RaidResultMessage
  | TradeListMessage
  | ChatBubbleMessage
  | AllianceUpdateMessage;
