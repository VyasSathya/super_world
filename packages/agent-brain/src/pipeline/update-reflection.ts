import { AgentUpdate } from "./agent-update.js";
import type { UpdateContext } from "./agent-update.js";
import { shouldReflect, reflect } from "../cognition/reflect.js";
import { retrieveTopK } from "../memory/retrieval.js";

/** Trigger reflection if importance threshold is met. */
export class UpdateReflection extends AgentUpdate {
  protected async process(ctx: UpdateContext): Promise<void> {
    const { cogState, profile } = ctx;

    if (!shouldReflect(cogState.importanceAccumulator)) return;

    const recentMemories = ctx.memoryStream.getRecent(20);
    const allMemories = ctx.memoryStream.getAll();

    const reflectionNodes = await reflect({
      agentName: profile.name,
      traits: profile.traits,
      importanceAccumulator: cogState.importanceAccumulator,
      recentMemories,
      allMemories,
      currentTick: ctx.currentTick,
      generateText: ctx.generateText,
      buildPrompt: ctx.buildPrompt,
      embedText: ctx.embedText,
      retrieveRelevant: async (query: string) => {
        const queryEmbedding = await ctx.embedText(query);
        const results = retrieveTopK(allMemories, ctx.currentTick, queryEmbedding);
        return results.map((r) => r.node);
      },
    });

    // Add reflection nodes to memory stream
    for (const node of reflectionNodes) {
      ctx.memoryStream.add(node);
    }

    // Reset accumulator and update tick
    cogState.importanceAccumulator = 0;
    cogState.lastReflectionTick = ctx.currentTick;
  }
}
