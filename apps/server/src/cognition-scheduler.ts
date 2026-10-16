import type { World } from "@super-world/world-engine";
import type { LLMProvider } from "@super-world/llm";
import type { LocalEmbeddings, AgentAction } from "@super-world/agent-brain";
import type { AgentState } from "@super-world/shared";
import {
  COGNITION_MEDIUM_INTERVAL_TICKS,
  COGNITION_FULL_INTERVAL_TICKS,
  VISION_RADIUS,
} from "@super-world/shared";
import { MemoryStream, createFullPipeline, createReactivePipeline } from "@super-world/agent-brain";
import { findPath } from "@super-world/world-engine";
import { LLMCallType } from "@super-world/llm";

/** Runs cognition cycles for all agents, staggered to avoid LLM burst. */
export class CognitionScheduler {
  private world: World;
  private llmProvider: LLMProvider | null;
  private embeddings: LocalEmbeddings;
  private running: boolean = false;
  private timer: ReturnType<typeof setInterval> | null = null;

  /** Agent states managed by the scheduler. */
  private agents: Map<string, AgentState> = new Map();
  private memoryStreams: Map<string, MemoryStream> = new Map();

  /** Pending actions from cognition to be consumed by the game loop. */
  private pendingActions: Array<{ agentId: string; action: AgentAction }> = [];

  /** Stagger counter to spread cognition across ticks. */
  private staggerIndex: number = 0;

  /** Callback for queueing decisions into the game loop. */
  onDecision?: (agentId: string, action: AgentAction) => void;

  constructor(
    world: World,
    llmProvider: LLMProvider | null,
    embeddings: LocalEmbeddings,
  ) {
    this.world = world;
    this.llmProvider = llmProvider;
    this.embeddings = embeddings;
  }

  /** Register an agent for cognition scheduling. */
  registerAgent(state: AgentState): void {
    this.agents.set(state.characterId, state);
    if (!this.memoryStreams.has(state.characterId)) {
      this.memoryStreams.set(state.characterId, new MemoryStream());
    }
  }

  /** Number of registered agents. */
  get agentCount(): number {
    return this.agents.size;
  }

  /** Get a specific agent's memory stream. */
  getMemoryStream(agentId: string): MemoryStream | undefined {
    return this.memoryStreams.get(agentId);
  }

  /** Get all memory streams for persistence. */
  getAllMemoryStreams(): Map<string, MemoryStream> {
    return this.memoryStreams;
  }

  /** Get all agent states for persistence. */
  getAllAgentStates(): Map<string, AgentState> {
    return this.agents;
  }

  start(): void {
    if (this.running) return;
    this.running = true;

    // Run cognition check every second (not every tick, to save resources)
    this.timer = setInterval(() => this.tick(), 1000);
  }

  stop(): void {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private tick(): void {
    if (!this.running) return;

    const agentIds = Array.from(this.agents.keys());
    if (agentIds.length === 0) return;

    // Stagger: run one agent per tick cycle
    const agentId = agentIds[this.staggerIndex % agentIds.length];
    this.staggerIndex++;

    if (agentId) {
      this.runAgentCognition(agentId).catch((err) => {
        console.error(`Cognition error for agent ${agentId}:`, err);
      });
    }
  }

  /** Run a single cognition pass for one agent. */
  private async runAgentCognition(agentId: string): Promise<void> {
    const agentState = this.agents.get(agentId);
    if (!agentState) {
      console.warn(`[CognitionScheduler] Agent state not found for "${agentId}", skipping cognition`);
      return;
    }

    const character = this.world.getCharacter(agentId);
    if (!character || !character.alive) return; // Expected: dead/removed characters skip silently

    const memoryStream = this.memoryStreams.get(agentId);
    if (!memoryStream) {
      console.warn(`[CognitionScheduler] Memory stream not found for "${agentId}", skipping cognition`);
      return;
    }

    const currentTick = this.world.tick;

    // Determine if we should run full or reactive pipeline
    const ticksSinceLastPlan =
      currentTick - agentState.cognitive.lastPlanTick;
    const isFullCycle = ticksSinceLastPlan >= COGNITION_FULL_INTERVAL_TICKS;

    const pipeline = isFullCycle
      ? createFullPipeline()
      : createReactivePipeline();

    const world = this.world;
    const llmProvider = this.llmProvider;
    const embeddings = this.embeddings;

    const charPos = { col: character.position.col, row: character.position.row };

    await pipeline.update({
      agentId,
      profile: agentState.profile,
      cogState: agentState.cognitive,
      memoryStream,
      currentTick,
      characterPosition: charPos,
      hasLLM: !!llmProvider,
      generateText: async (system, user, callType) => {
        if (!llmProvider) return "";
        const response = await llmProvider.complete({
          system,
          user,
          callType: callType as LLMCallType,
        });
        return response.content;
      },
      buildPrompt: async (_template) => {
        return { system: "", user: "" };
      },
      embedText: async (text) => {
        return embeddings.embed(text);
      },
      getNearbyEntities: (pos, radius) => {
        const chars = world.getCharactersInRadius(
          { col: pos.col, row: pos.row },
          radius,
        );
        return chars
          .filter((c) => c.id !== agentId)
          .map((c) => ({
            id: c.id,
            name: c.name,
            type: "character",
            position: c.position,
            animationState: c.animationState,
            spriteId: c.spriteId,
          }));
      },
      findPath: (start, end) => {
        return findPath(
          world.grid,
          { col: start.col, row: start.row },
          { col: end.col, row: end.row },
        );
      },
      resolveAddress: (_address) => {
        return null;
      },
      queueAction: (action) => {
        if (this.onDecision) {
          this.onDecision(agentId, action);
        } else {
          console.warn(`[CognitionScheduler] onDecision not set, dropping action "${action.type}" for agent "${agentId}"`);
        }
      },
      // ─── Strategy context ────────────────────────────────────────────
      getPlotState: () => {
        const plot = world.plotManager.getPlotByOwner(agentId);
        if (!plot) return null;
        const buildings = world.getBuildingsOnPlot(plot.id);
        return {
          plotId: plot.id,
          storedResources: { ...plot.storedResources },
          buildingDefIds: buildings.map((b) => b.definitionId),
          buildingsUnderConstruction: buildings
            .filter((b) => !b.constructed)
            .map((b) => b.definitionId),
          defenseScore: plot.defenseScore,
        };
      },
      getNearbyResourceNodes: (pos, radius) => {
        return world
          .getWorldObjectsInRadius({ col: pos.col, row: pos.row }, radius)
          .filter((obj) => obj.type === "resource_node")
          .map((obj) => ({
            id: obj.id,
            resourceType: obj.resourceType ?? "wood",
            amount: obj.resourceAmount ?? 0,
            position: obj.position,
            depleted: obj.depleted ?? false,
          }));
      },
    });
  }
}
