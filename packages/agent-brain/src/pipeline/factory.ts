import { AgentUpdate } from "./agent-update.js";
import { UpdateMemory } from "./update-memory.js";
import { UpdatePlans } from "./update-plans.js";
import { UpdateActivity } from "./update-activity.js";
import { UpdateConversation } from "./update-conversation.js";
import { UpdateReflection } from "./update-reflection.js";

/** Create the full cognition pipeline (all steps). */
export function createFullPipeline(): AgentUpdate {
  const memory = new UpdateMemory();
  const plans = new UpdatePlans();
  const activity = new UpdateActivity();
  const conversation = new UpdateConversation();
  const reflection = new UpdateReflection();

  memory.setNext(plans).setNext(activity).setNext(conversation).setNext(reflection);

  return memory;
}

/** Create a reactive pipeline (perception + action only, no planning/reflection). */
export function createReactivePipeline(): AgentUpdate {
  const memory = new UpdateMemory();
  const activity = new UpdateActivity();

  memory.setNext(activity);

  return memory;
}
