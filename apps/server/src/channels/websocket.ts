import { randomUUID } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import type { ChannelAdapter, MessageCallback } from "./channel-adapter.js";
import type { ChannelType } from "@super-world/shared";

export class WebSocketAdapter implements ChannelAdapter {
  readonly channelType: ChannelType = "websocket";
  private wss: WebSocketServer | null = null;
  private port: number;
  private messageCallback?: MessageCallback;
  private disconnectCallback?: (clientId: string) => void;
  private clients: Map<string, WebSocket> = new Map();

  constructor(port: number) {
    this.port = port;
  }

  async initialize(): Promise<void> {
    this.wss = new WebSocketServer({ port: this.port });
    this.wss.on("connection", (ws) => {
      const clientId = randomUUID();
      this.clients.set(clientId, ws);

      ws.on("message", (data) => {
        const text = data.toString();
        this.messageCallback?.(clientId, "websocket", text);
      });

      ws.on("close", () => {
        this.clients.delete(clientId);
        this.disconnectCallback?.(clientId);
      });
    });
  }

  onDisconnect(cb: (clientId: string) => void): void {
    this.disconnectCallback = cb;
  }

  async shutdown(): Promise<void> {
    this.wss?.close();
    this.clients.clear();
  }

  onMessage(cb: MessageCallback): void {
    this.messageCallback = cb;
  }

  async send(externalId: string, text: string): Promise<void> {
    const ws = this.clients.get(externalId);
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(text);
    }
  }

  /** Broadcast to all connected clients. */
  broadcast(text: string): void {
    for (const ws of this.clients.values()) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(text);
      }
    }
  }
}
