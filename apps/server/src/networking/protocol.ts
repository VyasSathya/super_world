import type { ClientMessage, ServerMessage } from "@super-world/shared";

/** Serialize a server message to JSON string. */
export function serializeMessage(msg: ServerMessage): string {
  return JSON.stringify(msg);
}

/** Deserialize a client message from JSON string. Returns null if invalid. */
export function deserializeMessage(data: string): ClientMessage | null {
  try {
    const parsed = JSON.parse(data);
    if (!parsed || typeof parsed.type !== "string") return null;
    return parsed as ClientMessage;
  } catch {
    return null;
  }
}

/** Validate a client message has required fields. */
export function validateMessage(msg: ClientMessage): boolean {
  switch (msg.type) {
    case "player_command":
      return typeof msg.text === "string" && msg.text.length > 0;
    case "player_move":
      return ["north", "south", "east", "west"].includes(msg.direction);
    case "player_interact":
      return typeof msg.targetId === "string";
    case "player_chat":
      return typeof msg.message === "string";
    case "auth":
      return typeof msg.token === "string";
    case "ping":
      return typeof msg.timestamp === "number";
    default:
      return false;
  }
}
