import { Client, GatewayIntentBits } from "discord.js";
import type { ChannelAdapter, MessageCallback } from "./channel-adapter.js";
import type { ChannelType } from "@super-world/shared";

export class DiscordAdapter implements ChannelAdapter {
  readonly channelType: ChannelType = "discord";
  private client: Client;
  private token: string;
  private messageCallback?: MessageCallback;

  constructor(token: string) {
    this.token = token;
    this.client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.DirectMessages,
      ],
    });
  }

  async initialize(): Promise<void> {
    this.client.on("messageCreate", (message) => {
      if (message.author.bot) return;
      const externalId = message.author.id;
      const text = message.content;
      const msg = JSON.stringify({
        type: "player_command",
        text,
        sessionId: externalId,
      });
      this.messageCallback?.(externalId, "discord", msg);
    });

    await this.client.login(this.token);
  }

  async shutdown(): Promise<void> {
    await this.client.destroy();
  }

  onMessage(cb: MessageCallback): void {
    this.messageCallback = cb;
  }

  async send(externalId: string, text: string): Promise<void> {
    const user = await this.client.users.fetch(externalId);
    await user.send(text);
  }
}
