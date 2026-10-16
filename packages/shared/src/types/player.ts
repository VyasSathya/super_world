/** Channel types for player connections. */
export type ChannelType = "websocket" | "telegram" | "discord";

/** A link between a player and an external channel. */
export interface ChannelLink {
  channelType: ChannelType;
  /** External ID in that channel (e.g. Telegram user ID, Discord user ID). */
  externalId: string;
  /** Display name from the channel. */
  displayName: string;
  /** When this link was established. */
  linkedAt: number;
}

/** A player session. */
export interface Session {
  id: string;
  playerId: string;
  channelType: ChannelType;
  /** External ID for this session's channel. */
  externalId: string;
  /** When the session was created. */
  createdAt: number;
  /** Last activity timestamp. */
  lastActiveAt: number;
  /** Whether the session is currently connected. */
  connected: boolean;
}

/** A player — owns one or more characters. */
export interface Player {
  id: string;
  /** Primary display name. */
  name: string;
  /** Channel links (can connect from multiple channels). */
  channels: ChannelLink[];
  /** Character IDs owned by this player. */
  characterIds: string[];
  /** Currently active character ID. */
  activeCharacterId: string | null;
  /** Active session IDs. */
  sessionIds: string[];
  /** When the player was created. */
  createdAt: number;
  /** Last time the player was online. */
  lastOnlineAt: number;
}
