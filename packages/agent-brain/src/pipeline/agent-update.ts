import type { AgentProfile, AgentCognitiveState } from "@super-world/shared";
import type { MemoryStream } from "../memory/memory-stream.js";
import type { AgentAction } from "../cognition/execute.js";

/** Resource node visible to the agent. */
export interface NearbyResourceNode {
  id: string;
  resourceType: string;
  amount: number;
  position: { col: number; row: number };
  depleted: boolean;
}

/** Summary of the agent's plot state. */
export interface PlotState {
  plotId: string;
  storedResources: Record<string, number>;
  buildingDefIds: string[];
  buildingsUnderConstruction: string[];
  defenseScore: number;
}

/** Context passed through the pipeline. */
export interface UpdateContext {
  agentId: string;
  profile: AgentProfile;
  cogState: AgentCognitiveState;
  memoryStream: MemoryStream;
  currentTick: number;
  /** Current character position in the world. */
  characterPosition: { col: number; row: number };
  /** Whether an LLM is available for text generation. */
  hasLLM: boolean;
  /** LLM call function. */
  generateText: (
    system: string,
    user: string,
    callType: string,
  ) => Promise<string>;
  /** Prompt builder. */
  buildPrompt: (
    template: string,
  ) => Promise<{ system: string; user: string }>;
  /** Embed text function. */
  embedText: (text: string) => Promise<number[]>;
  /** World query functions. */
  getNearbyEntities: (
    pos: { col: number; row: number },
    radius: number,
  ) => Array<{
    id: string;
    name: string;
    type: string;
    position: { col: number; row: number };
    animationState: string;
    spriteId: string;
  }>;
  findPath: (
    start: { col: number; row: number },
    end: { col: number; row: number },
  ) => Array<{ col: number; row: number }>;
  resolveAddress: (address: string) => { col: number; row: number } | null;
  /** Queue an action for the game loop to process. */
  queueAction: (action: AgentAction) => void;

  // ─── Strategy context (world state for autonomous decisions) ─────────
  /** Get the agent's plot state (resources, buildings). */
  getPlotState?: () => PlotState | null;
  /** Get resource nodes near a position. */
  getNearbyResourceNodes?: (
    pos: { col: number; row: number },
    radius: number,
  ) => NearbyResourceNode[];
}

/** Abstract pipeline handler. */
export abstract class AgentUpdate {
  private next: AgentUpdate | null = null;

  setNext(handler: AgentUpdate): AgentUpdate {
    this.next = handler;
    return handler;
  }

  async update(ctx: UpdateContext): Promise<void> {
    await this.process(ctx);
    if (this.next) {
      await this.next.update(ctx);
    }
  }

  protected abstract process(ctx: UpdateContext): Promise<void>;
}
