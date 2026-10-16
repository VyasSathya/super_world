import { randomUUID } from "node:crypto";
import type { Player, ChannelLink, ChannelType } from "@super-world/shared";

export class PlayerManager {
  private players: Map<string, Player> = new Map();
  private byExternalId: Map<string, string> = new Map();

  createPlayer(
    name: string,
    channelType: ChannelType,
    externalId: string,
  ): Player {
    const player: Player = {
      id: randomUUID(),
      name,
      channels: [
        {
          channelType,
          externalId,
          displayName: name,
          linkedAt: Date.now(),
        },
      ],
      characterIds: [],
      activeCharacterId: null,
      sessionIds: [],
      createdAt: Date.now(),
      lastOnlineAt: Date.now(),
    };

    this.players.set(player.id, player);
    this.byExternalId.set(`${channelType}:${externalId}`, player.id);
    return player;
  }

  getPlayer(id: string): Player | undefined {
    return this.players.get(id);
  }

  getPlayerByExternalId(
    channelType: ChannelType,
    externalId: string,
  ): Player | undefined {
    const playerId = this.byExternalId.get(`${channelType}:${externalId}`);
    if (!playerId) return undefined;
    return this.players.get(playerId);
  }

  addChannel(playerId: string, link: ChannelLink): void {
    const player = this.players.get(playerId);
    if (!player) return;
    player.channels.push(link);
    this.byExternalId.set(
      `${link.channelType}:${link.externalId}`,
      playerId,
    );
  }

  setActiveCharacter(playerId: string, characterId: string): void {
    const player = this.players.get(playerId);
    if (!player) return;
    player.activeCharacterId = characterId;
    if (!player.characterIds.includes(characterId)) {
      player.characterIds.push(characterId);
    }
  }

  getOnlinePlayers(): Player[] {
    const now = Date.now();
    const onlineThreshold = 5 * 60 * 1000; // 5 minutes
    return Array.from(this.players.values()).filter(
      (p) => now - p.lastOnlineAt < onlineThreshold,
    );
  }

  getAllPlayers(): Player[] {
    return Array.from(this.players.values());
  }
}
