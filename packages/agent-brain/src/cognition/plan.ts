import type { AgentPlan, AgentProfile } from "@super-world/shared";

export interface PlanningContext {
  profile: AgentProfile;
  currentTime: number;
  gameDay: number;
  worldContext: string;
  recentMemories: string[];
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
}

let nextPlanId = 1;

function makePlanId(): string {
  return `plan-${nextPlanId++}`;
}

/** Generate a daily plan (5-8 activities). */
export async function generateDailyPlan(
  ctx: PlanningContext,
): Promise<AgentPlan[]> {
  const memorySummary = ctx.recentMemories.join("\n- ");

  const systemPrompt = `You are generating a daily schedule for ${ctx.profile.name}, a ${ctx.profile.archetype} character.
Backstory: ${ctx.profile.backstory}
Traits: ${ctx.profile.traits.join(", ")}
Goals: ${ctx.profile.goals.join(", ")}
Lifestyle: ${ctx.profile.lifestyle}`;

  const userPrompt = `It is day ${ctx.gameDay}, current game-time: ${ctx.currentTime} minutes.
World context: ${ctx.worldContext}
Recent memories:
- ${memorySummary}

Generate a daily plan with 5-8 activities. For each activity, provide:
1) Description of activity
2) Location (address)
3) Duration in game-minutes
4) Start time in game-minutes from midnight
5) An emoji representing the activity

Format each as: TIME|DURATION|LOCATION|EMOJI|DESCRIPTION
Example: 480|60|Town Center:Market|🛒|Go shopping at the market`;

  const response = await ctx.generateText(systemPrompt, userPrompt, "plan");

  const plans: AgentPlan[] = [];
  const lines = response.split("\n").filter((l) => l.includes("|"));

  for (const line of lines) {
    const parts = line.split("|").map((p) => p.trim());
    if (parts.length >= 5) {
      plans.push({
        id: makePlanId(),
        startTime: parseInt(parts[0]!, 10) || 0,
        durationMinutes: parseInt(parts[1]!, 10) || 60,
        locationTarget: parts[2],
        emoji: parts[3],
        description: parts[4]!,
        completed: false,
      });
    }
  }

  // Fallback: if LLM returned no parseable plans, create a default one
  if (plans.length === 0) {
    plans.push({
      id: makePlanId(),
      description: "Explore the surroundings",
      durationMinutes: 120,
      startTime: ctx.currentTime,
      completed: false,
      emoji: "🔍",
    });
  }

  return plans;
}

/** Generate hourly sub-steps for current activity. */
export async function generateHourlyPlan(
  ctx: PlanningContext,
  dailyPlanSummary: string,
): Promise<AgentPlan[]> {
  const systemPrompt = `You are breaking down a high-level activity into concrete 5-15 minute steps for ${ctx.profile.name}.
Traits: ${ctx.profile.traits.join(", ")}`;

  const userPrompt = `Current daily plan summary: ${dailyPlanSummary}
Current game-time: ${ctx.currentTime} minutes.

Break this into 3-6 concrete sub-steps. For each step provide:
TIME|DURATION|LOCATION|EMOJI|DESCRIPTION`;

  const response = await ctx.generateText(
    systemPrompt,
    userPrompt,
    "plan",
  );

  const plans: AgentPlan[] = [];
  const lines = response.split("\n").filter((l) => l.includes("|"));

  for (const line of lines) {
    const parts = line.split("|").map((p) => p.trim());
    if (parts.length >= 5) {
      plans.push({
        id: makePlanId(),
        startTime: parseInt(parts[0]!, 10) || ctx.currentTime,
        durationMinutes: parseInt(parts[1]!, 10) || 15,
        locationTarget: parts[2],
        emoji: parts[3],
        description: parts[4]!,
        completed: false,
      });
    }
  }

  if (plans.length === 0) {
    plans.push({
      id: makePlanId(),
      description: dailyPlanSummary,
      durationMinutes: 30,
      startTime: ctx.currentTime,
      completed: false,
    });
  }

  return plans;
}

/** Decompose a high-level task into concrete steps. */
export async function decomposeTask(
  ctx: PlanningContext,
  task: string,
): Promise<string[]> {
  const systemPrompt = `You are decomposing a task into concrete action steps for ${ctx.profile.name}.`;
  const userPrompt = `Task: ${task}

Break this into 3-5 concrete steps. One step per line, no numbering.`;

  const response = await ctx.generateText(
    systemPrompt,
    userPrompt,
    "plan",
  );

  return response
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}
