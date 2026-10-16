import { AgentUpdate } from "./agent-update.js";
import type { UpdateContext } from "./agent-update.js";
import { decideAction } from "../cognition/execute.js";
import { chooseAction } from "../cognition/strategy.js";

/** Determine current action from plan (or strategy if no plans) and queue it. */
export class UpdateActivity extends AgentUpdate {
  protected async process(ctx: UpdateContext): Promise<void> {
    const { cogState } = ctx;

    // Get current plan step
    const currentPlan =
      cogState.currentPlanIndex < cogState.hourlyPlan.length
        ? cogState.hourlyPlan[cogState.currentPlanIndex] ?? null
        : null;

    // If we have a plan step, convert it to a concrete action
    if (currentPlan) {
      const position = ctx.characterPosition;
      const action = decideAction({
        currentPlan,
        position,
        findPath: (target) => ctx.findPath(position, target),
        resolveAddress: ctx.resolveAddress,
      });

      cogState.currentAction = action.description;
      if (currentPlan.emoji) {
        cogState.currentEmoji = currentPlan.emoji;
      }
      if (currentPlan.locationTarget) {
        cogState.currentAddress = currentPlan.locationTarget.split(":");
      }

      ctx.queueAction(action);
      return;
    }

    // No plan available — use autonomous strategy
    const plotState = ctx.getPlotState?.() ?? null;
    const nearbyResources = ctx.getNearbyResourceNodes?.(ctx.characterPosition, 10) ?? [];
    const nearbyEntities = ctx.getNearbyEntities(ctx.characterPosition, 6);

    const action = chooseAction({
      profile: ctx.profile,
      position: ctx.characterPosition,
      plotState,
      nearbyResources,
      nearbyEntities,
      findPath: (target) => ctx.findPath(ctx.characterPosition, target),
      currentTick: ctx.currentTick,
    });

    cogState.currentAction = action.description;
    cogState.currentEmoji = "";

    ctx.queueAction(action);
  }
}
