import { AgentUpdate } from "./agent-update.js";
import type { UpdateContext } from "./agent-update.js";
import { RULE_BASED_IMPORTANCE } from "@super-world/shared";

/** Score unweighted memories - rule-based for common, LLM for novel. */
export class UpdateMemory extends AgentUpdate {
  protected async process(ctx: UpdateContext): Promise<void> {
    const unscored = ctx.memoryStream.getUnscored();

    for (const node of unscored) {
      // Check if the description contains a known animation state / event type
      const descLower = node.description.toLowerCase();
      let ruleScore: number | undefined;

      for (const [key, score] of Object.entries(RULE_BASED_IMPORTANCE)) {
        if (descLower.includes(key)) {
          ruleScore = score;
          break;
        }
      }

      if (ruleScore !== undefined) {
        ctx.memoryStream.markScored(node.id, ruleScore);
      } else {
        // Use LLM to score importance
        const systemPrompt =
          "You are scoring the importance of a memory on a scale of 1-10. " +
          "1 = mundane (eating, sleeping), 5 = moderate (conversation, crafting), " +
          "10 = critical (death, major discovery, player instruction). " +
          "Respond with just a number.";
        const userPrompt = `Memory: "${node.description}"\nImportance (1-10):`;

        try {
          const response = await ctx.generateText(
            systemPrompt,
            userPrompt,
            "importance",
          );
          const score = Math.min(
            10,
            Math.max(1, parseInt(response.trim(), 10) || 5),
          );
          ctx.memoryStream.markScored(node.id, score);
        } catch {
          // Fallback to moderate importance on error
          ctx.memoryStream.markScored(node.id, 5);
        }
      }

      // Accumulate importance for reflection trigger
      ctx.cogState.importanceAccumulator += node.importance;
    }
  }
}
