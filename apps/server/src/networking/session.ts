import { randomUUID } from "node:crypto";
import type { Session, ChannelType } from "@super-world/shared";
import {
  SESSION_TIMEOUT_MS,
  MAX_SESSIONS,
} from "@super-world/shared";

export class SessionManager {
  private sessions: Map<string, Session> = new Map();
  private byExternalId: Map<string, string> = new Map();

  createSession(
    playerId: string,
    channelType: ChannelType,
    externalId: string,
  ): Session {
    // Enforce max sessions
    if (this.sessions.size >= MAX_SESSIONS) {
      this.cleanup();
    }

    const session: Session = {
      id: randomUUID(),
      playerId,
      channelType,
      externalId,
      createdAt: Date.now(),
      lastActiveAt: Date.now(),
      connected: true,
    };

    this.sessions.set(session.id, session);
    this.byExternalId.set(`${channelType}:${externalId}`, session.id);
    return session;
  }

  getSession(id: string): Session | undefined {
    return this.sessions.get(id);
  }

  getSessionByExternalId(
    channelType: ChannelType,
    externalId: string,
  ): Session | undefined {
    const sessionId = this.byExternalId.get(`${channelType}:${externalId}`);
    if (!sessionId) return undefined;
    return this.sessions.get(sessionId);
  }

  heartbeat(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.lastActiveAt = Date.now();
    }
  }

  disconnect(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.connected = false;
      this.byExternalId.delete(
        `${session.channelType}:${session.externalId}`,
      );
      this.sessions.delete(sessionId);
    }
  }

  /** Clean up timed-out sessions. */
  cleanup(): string[] {
    const now = Date.now();
    const removed: string[] = [];

    for (const [id, session] of this.sessions) {
      if (now - session.lastActiveAt > SESSION_TIMEOUT_MS) {
        this.byExternalId.delete(
          `${session.channelType}:${session.externalId}`,
        );
        this.sessions.delete(id);
        removed.push(id);
      }
    }

    return removed;
  }

  getActiveSessions(): Session[] {
    return Array.from(this.sessions.values()).filter((s) => s.connected);
  }

  getSessionCount(): number {
    return this.sessions.size;
  }
}
