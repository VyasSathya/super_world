import { AgentUpdate } from "./agent-update.js";
import type { UpdateContext } from "./agent-update.js";
import { CONVERSATION_COOLDOWN_TICKS, VISION_RADIUS } from "@super-world/shared";
import { canConverse, generateConversation } from "../cognition/converse.js";

/** Handle conversation initiation when agents are co-located. */
export class UpdateConversation extends AgentUpdate {
  protected async process(ctx: UpdateContext): Promise<void> {
    const { cogState, profile } = ctx;

    // Skip if already in conversation
    if (cogState.inConversation) return;

    // Check for nearby agents (within 1 tile)
    const nearby = ctx.getNearbyEntities({ col: 0, row: 0 }, 1);
    const otherAgents = nearby.filter(
      (e) => e.type === "agent" && e.id !== ctx.agentId,
    );

    if (otherAgents.length === 0) return;

    // Try to start a conversation with the first eligible agent
    for (const other of otherAgents) {
      if (!canConverse(cogState.conversationCooldowns, other.id, ctx.currentTick)) {
        continue;
      }

      // Generate conversation
      const result = await generateConversation({
        agent1: {
          id: ctx.agentId,
          name: profile.name,
          backstory: profile.backstory,
          traits: profile.traits,
          activity: cogState.currentAction,
        },
        agent2: {
          id: other.id,
          name: other.name,
          backstory: "",
          traits: [],
          activity: other.animationState,
        },
        location: cogState.currentAddress.join(":") || "unknown",
        sharedMemories: [],
        currentTick: ctx.currentTick,
        generateText: ctx.generateText,
        buildPrompt: ctx.buildPrompt,
      });

      // Add conversation memories to stream
      for (const node of result.memoryNodes) {
        ctx.memoryStream.add(node);
      }

      // Set cooldowns
      cogState.conversationCooldowns[other.id] =
        ctx.currentTick + CONVERSATION_COOLDOWN_TICKS;

      // Only one conversation per update
      break;
    }
  }
}
