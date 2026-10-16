import type { ChannelType } from "@super-world/shared";

export type MessageCallback = (
  externalId: string,
  channelType: ChannelType,
  rawMessage: string,
) => void;

export interface ChannelAdapter {
  readonly channelType: ChannelType;

  /** Start the adapter. */
  initialize(): Promise<void>;

  /** Stop the adapter. */
  shutdown(): Promise<void>;

  /** Register message handler. */
  onMessage(cb: MessageCallback): void;

  /** Send a text message to a user. */
  send(externalId: string, text: string): Promise<void>;
}
