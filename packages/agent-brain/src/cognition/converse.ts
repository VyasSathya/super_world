import type { ConceptNode } from "@super-world/shared";
import { CONVERSATION_COOLDOWN_TICKS } from "@super-world/shared";
import { createConceptNode } from "../memory/concept-node.js";

export interface ConversationContext {
  agent1: {
    id: string;
    name: string;
    backstory: string;
    traits: string[];
    activity: string;
  };
  agent2: {
    id: string;
    name: string;
    backstory: string;
    traits: string[];
    activity: string;
  };
  location: string;
  sharedMemories: string[];
  currentTick: number;
  generateText: (
    system: string,
    user: string,
    callType: string,
  ) => Promise<string>;
  buildPrompt: (
    template: string,
  ) => Promise<{ system: string; user: string }>;
}

/** Check if two agents can converse (cooldown check). */
export function canConverse(
  agent1Cooldowns: Record<string, number>,
  agent2Id: string,
  currentTick: number,
): boolean {
  const cooldownExpiry = agent1Cooldowns[agent2Id];
  if (cooldownExpiry === undefined) return true;
  return currentTick >= cooldownExpiry;
}

/** Generate a multi-turn conversation between two agents. */
export async function generateConversation(
  ctx: ConversationContext,
): Promise<{
  lines: Array<{ speaker: string; text: string }>;
  memoryNodes: ConceptNode[];
}> {
  const systemPrompt = `You are simulating a conversation between two characters who meet at ${ctx.location}.

Character 1: ${ctx.agent1.name}
- Backstory: ${ctx.agent1.backstory}
- Traits: ${ctx.agent1.traits.join(", ")}
- Currently: ${ctx.agent1.activity}

Character 2: ${ctx.agent2.name}
- Backstory: ${ctx.agent2.backstory}
- Traits: ${ctx.agent2.traits.join(", ")}
- Currently: ${ctx.agent2.activity}`;

  const sharedCtx =
    ctx.sharedMemories.length > 0
      ? `Shared context:\n- ${ctx.sharedMemories.join("\n- ")}`
      : "They have no shared memories yet.";

  const userPrompt = `${sharedCtx}

Generate a natural 3-5 line conversation. Format each line as:
SPEAKER_NAME: dialogue text

Make it feel natural and reflect their personalities.`;

  const response = await ctx.generateText(
    systemPrompt,
    userPrompt,
    "conversation",
  );

  const lines: Array<{ speaker: string; text: string }> = [];
  for (const line of response.split("\n")) {
    const colonIndex = line.indexOf(":");
    if (colonIndex > 0) {
      const speaker = line.slice(0, colonIndex).trim();
      const text = line.slice(colonIndex + 1).trim();
      if (speaker.length > 0 && text.length > 0) {
        lines.push({ speaker, text });
      }
    }
  }

  // Create memory nodes for both agents
  const memoryNodes: ConceptNode[] = [];
  const conversationSummary = lines
    .map((l) => `${l.speaker}: ${l.text}`)
    .join(" | ");

  // Memory for agent 1
  const node1 = createConceptNode(
    ctx.agent1.name,
    "conversed with",
    ctx.agent2.name,
    `${ctx.agent1.name} had a conversation with ${ctx.agent2.name} at ${ctx.location}: ${conversationSummary}`,
    "conversation",
    ctx.currentTick,
    5,
  );
  memoryNodes.push(node1);

  // Memory for agent 2
  const node2 = createConceptNode(
    ctx.agent2.name,
    "conversed with",
    ctx.agent1.name,
    `${ctx.agent2.name} had a conversation with ${ctx.agent1.name} at ${ctx.location}: ${conversationSummary}`,
    "conversation",
    ctx.currentTick,
    5,
  );
  memoryNodes.push(node2);

  return { lines, memoryNodes };
}
