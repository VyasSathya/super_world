import { Bot } from "grammy";
import type { ChannelAdapter, MessageCallback } from "./channel-adapter.js";
import type { ChannelType } from "@super-world/shared";

export class TelegramAdapter implements ChannelAdapter {
  readonly channelType: ChannelType = "telegram";
  private bot: Bot;
  private messageCallback?: MessageCallback;

  constructor(token: string) {
    this.bot = new Bot(token);
  }

  async initialize(): Promise<void> {
    this.bot.on("message:text", (ctx) => {
      const externalId = ctx.from.id.toString();
      const text = ctx.message.text;
      const msg = JSON.stringify({
        type: "player_command",
        text,
        sessionId: externalId,
      });
      this.messageCallback?.(externalId, "telegram", msg);
    });

    // Start polling (non-blocking)
    this.bot.start();
  }

  async shutdown(): Promise<void> {
    await this.bot.stop();
  }

  onMessage(cb: MessageCallback): void {
    this.messageCallback = cb;
  }

  async send(externalId: string, text: string): Promise<void> {
    await this.bot.api.sendMessage(parseInt(externalId), text);
  }
}
