import type { ClientMessage, ChannelType } from "@super-world/shared";
import type { ChannelAdapter } from "../channels/channel-adapter.js";
import type { SessionManager } from "./session.js";
import { deserializeMessage, validateMessage } from "./protocol.js";

export class MessageRouter {
  private sessionManager: SessionManager;
  private adapters: Map<string, ChannelAdapter> = new Map();
  private messageHandler?: (
    characterId: string,
    message: ClientMessage,
  ) => Promise<void>;

  /** Map of playerId -> characterId for routing. */
  private playerCharacterMap: Map<string, string> = new Map();

  constructor(sessionManager: SessionManager) {
    this.sessionManager = sessionManager;
  }

  registerAdapter(name: string, adapter: ChannelAdapter): void {
    this.adapters.set(name, adapter);
    adapter.onMessage(
      (externalId: string, channelType: ChannelType, rawMessage: string) => {
        this.routeInbound(externalId, channelType, rawMessage);
      },
    );
  }

  onMessage(
    handler: (characterId: string, message: ClientMessage) => Promise<void>,
  ): void {
    this.messageHandler = handler;
  }

  /** Map a player to their active character. */
  setPlayerCharacter(playerId: string, characterId: string): void {
    this.playerCharacterMap.set(playerId, characterId);
  }

  private async routeInbound(
    externalId: string,
    channelType: ChannelType,
    rawMessage: string,
  ): Promise<void> {
    const msg = deserializeMessage(rawMessage);
    if (!msg) return;
    if (!validateMessage(msg)) return;

    // Find or create session
    let session = this.sessionManager.getSessionByExternalId(
      channelType,
      externalId,
    );
    if (!session) {
      session = this.sessionManager.createSession(
        externalId,
        channelType,
        externalId,
      );
    }

    this.sessionManager.heartbeat(session.id);

    // Resolve character ID
    const characterId = this.playerCharacterMap.get(session.playerId);
    if (!characterId) return;

    if (this.messageHandler) {
      await this.messageHandler(characterId, msg);
    }
  }

  /** Send a message to a player via their connected channel. */
  async sendToPlayer(playerId: string, message: string): Promise<void> {
    for (const adapter of this.adapters.values()) {
      // Find session for this player on this adapter's channel
      const sessions = this.sessionManager.getActiveSessions();
      for (const session of sessions) {
        if (
          session.playerId === playerId &&
          session.channelType === adapter.channelType
        ) {
          await adapter.send(session.externalId, message);
        }
      }
    }
  }
}
