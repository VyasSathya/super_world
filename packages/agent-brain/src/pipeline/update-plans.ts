import { AgentUpdate } from "./agent-update.js";
import type { UpdateContext } from "./agent-update.js";
import { generateDailyPlan, generateHourlyPlan } from "../cognition/plan.js";

/** Check if current plan needs updating, generate new plans if so. */
export class UpdatePlans extends AgentUpdate {
  protected async process(ctx: UpdateContext): Promise<void> {
    // Skip plan generation when no LLM — strategy handles decisions instead
    if (!ctx.hasLLM) return;

    const { cogState, profile } = ctx;

    // Check if daily plan is empty or exhausted
    const needsDailyPlan = cogState.dailyPlan.length === 0;

    // Check if hourly plan is exhausted
    const hourlyExhausted =
      cogState.hourlyPlan.length === 0 ||
      cogState.currentPlanIndex >= cogState.hourlyPlan.length;

    // Check if a high-importance observation warrants replanning
    const recentHighImportance = ctx.memoryStream
      .getRecent(5)
      .some((n) => n.importance >= 8 && n.type === "observation");

    if (needsDailyPlan || recentHighImportance) {
      const recentMemories = ctx.memoryStream
        .getRecent(10)
        .map((n) => n.description);

      const planCtx = {
        profile,
        currentTime: ctx.currentTick,
        gameDay: Math.floor(ctx.currentTick / (20 * 60 * 24)),
        worldContext: `Agent is at position, performing: ${cogState.currentAction}`,
        recentMemories,
        generateText: ctx.generateText,
        buildPrompt: ctx.buildPrompt,
      };

      cogState.dailyPlan = await generateDailyPlan(planCtx);
      cogState.lastPlanTick = ctx.currentTick;

      // Also regenerate hourly plan
      const dailySummary = cogState.dailyPlan
        .map((p) => p.description)
        .join("; ");
      cogState.hourlyPlan = await generateHourlyPlan(planCtx, dailySummary);
      cogState.currentPlanIndex = 0;
    } else if (hourlyExhausted && cogState.dailyPlan.length > 0) {
      const recentMemories = ctx.memoryStream
        .getRecent(10)
        .map((n) => n.description);

      const planCtx = {
        profile,
        currentTime: ctx.currentTick,
        gameDay: Math.floor(ctx.currentTick / (20 * 60 * 24)),
        worldContext: `Agent is at position, performing: ${cogState.currentAction}`,
        recentMemories,
        generateText: ctx.generateText,
        buildPrompt: ctx.buildPrompt,
      };

      const dailySummary = cogState.dailyPlan
        .map((p) => p.description)
        .join("; ");
      cogState.hourlyPlan = await generateHourlyPlan(planCtx, dailySummary);
      cogState.currentPlanIndex = 0;
    }
  }
}
