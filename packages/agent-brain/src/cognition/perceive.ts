import type { ConceptNode } from "@super-world/shared";
import {
  VISION_RADIUS,
  ATTENTION_BANDWIDTH,
  RULE_BASED_IMPORTANCE,
} from "@super-world/shared";
import { createConceptNode } from "../memory/concept-node.js";

export interface PerceptionContext {
  agentId: string;
  agentName: string;
  position: { col: number; row: number };
  currentTick: number;
  /** Function to get nearby entities. */
  getNearbyEntities: (
    pos: { col: number; row: number },
    radius: number,
  ) => Array<{
    id: string;
    name: string;
    type: string;
    position: { col: number; row: number };
    animationState: string;
    spriteId: string;
  }>;
}

/** Perceive nearby entities and create observation ConceptNodes. */
export function perceive(ctx: PerceptionContext): ConceptNode[] {
  const nearby = ctx.getNearbyEntities(ctx.position, VISION_RADIUS);

  // Filter out self
  const others = nearby.filter((e) => e.id !== ctx.agentId);

  // Sort by proximity (closest first) and limit to ATTENTION_BANDWIDTH
  const sorted = others
    .map((e) => ({
      entity: e,
      dist:
        Math.abs(e.position.col - ctx.position.col) +
        Math.abs(e.position.row - ctx.position.row),
    }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, ATTENTION_BANDWIDTH);

  const nodes: ConceptNode[] = [];

  for (const { entity } of sorted) {
    const description = `${ctx.agentName} saw ${entity.name} ${entity.animationState} nearby`;
    const ruleScore = RULE_BASED_IMPORTANCE[entity.animationState];

    if (ruleScore !== undefined) {
      // Rule-based scoring: create node with importance already set
      const node = createConceptNode(
        ctx.agentName,
        "saw",
        entity.name,
        description,
        "observation",
        ctx.currentTick,
        ruleScore,
      );
      nodes.push(node);
    } else {
      // Novel observation: needs LLM scoring
      const node = createConceptNode(
        ctx.agentName,
        "saw",
        entity.name,
        description,
        "observation",
        ctx.currentTick,
      );
      nodes.push(node);
    }
  }

  return nodes;
}
