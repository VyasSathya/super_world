import type { ConceptNode } from "@super-world/shared";
import {
  IMPORTANCE_TRIGGER,
  REFLECTION_FOCAL_POINTS,
  REFLECTION_MEMORIES_PER_FOCAL,
} from "@super-world/shared";
import { createConceptNode } from "../memory/concept-node.js";

export interface ReflectionContext {
  agentName: string;
  traits: string[];
  importanceAccumulator: number;
  recentMemories: ConceptNode[];
  allMemories: ConceptNode[];
  currentTick: number;
  generateText: (
    system: string,
    user: string,
    callType: string,
  ) => Promise<string>;
  buildPrompt: (
    template: string,
  ) => Promise<{ system: string; user: string }>;
  embedText: (text: string) => Promise<number[]>;
  retrieveRelevant: (query: string) => Promise<ConceptNode[]>;
}

/** Check if reflection should be triggered. */
export function shouldReflect(importanceAccumulator: number): boolean {
  return importanceAccumulator >= IMPORTANCE_TRIGGER;
}

/** Run 2-step reflection: focal points -> insights. */
export async function reflect(
  ctx: ReflectionContext,
): Promise<ConceptNode[]> {
  // Step 1: Generate focal points (questions) from recent memories
  const memoryDescriptions = ctx.recentMemories
    .slice(0, 20)
    .map((m) => `- ${m.description}`)
    .join("\n");

  const focalSystem = `You are ${ctx.agentName}, reflecting on recent experiences.
Traits: ${ctx.traits.join(", ")}`;

  const focalUser = `Given the following recent memories:
${memoryDescriptions}

Generate exactly ${REFLECTION_FOCAL_POINTS} high-level questions or themes that arise from these memories. One per line, no numbering.`;

  const focalResponse = await ctx.generateText(
    focalSystem,
    focalUser,
    "reflect",
  );

  const focalPoints = focalResponse
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .slice(0, REFLECTION_FOCAL_POINTS);

  // Step 2: For each focal point, retrieve relevant memories and generate insight
  const reflectionNodes: ConceptNode[] = [];

  for (const focal of focalPoints) {
    const relevantMemories = await ctx.retrieveRelevant(focal);
    const relevantDescriptions = relevantMemories
      .slice(0, REFLECTION_MEMORIES_PER_FOCAL)
      .map((m) => `- ${m.description}`)
      .join("\n");

    const insightSystem = `You are ${ctx.agentName}, deriving insights from your memories.
Traits: ${ctx.traits.join(", ")}`;

    const insightUser = `Focal question: ${focal}

Relevant memories:
${relevantDescriptions}

Based on these memories, provide a single insight or conclusion. Be concise (1-2 sentences).`;

    const insight = await ctx.generateText(
      insightSystem,
      insightUser,
      "reflect",
    );

    const trimmedInsight = insight.trim();
    if (trimmedInsight.length > 0) {
      const node = createConceptNode(
        ctx.agentName,
        "reflected",
        focal,
        trimmedInsight,
        "reflection",
        ctx.currentTick,
        8,
      );
      node.sourceIds = relevantMemories
        .slice(0, REFLECTION_MEMORIES_PER_FOCAL)
        .map((m) => m.id);
      node.depth = 1;
      node.embedding = await ctx.embedText(trimmedInsight);
      reflectionNodes.push(node);
    }
  }

  return reflectionNodes;
}
