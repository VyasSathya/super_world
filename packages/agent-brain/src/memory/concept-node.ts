import type { ConceptNode, MemoryType } from "@super-world/shared";
import { RECENCY_DECAY } from "@super-world/shared";

let nextNodeId = 1;

/** Create a new concept node. */
export function createConceptNode(
  subject: string,
  predicate: string,
  object: string,
  description: string,
  type: MemoryType,
  currentTick: number,
  importance?: number,
): ConceptNode {
  const id = `cn-${nextNodeId++}`;
  return {
    id,
    subject,
    predicate,
    object,
    description,
    type,
    importance: importance ?? 0,
    embedding: null,
    createdAt: currentTick,
    lastAccessedAt: currentTick,
    depth: type === "reflection" ? 1 : 0,
    sourceIds: [],
    scored: importance !== undefined,
    expiresAt: undefined,
  };
}

/** Compute recency score using exponential decay. */
export function computeRecency(
  node: ConceptNode,
  currentTick: number,
): number {
  const elapsed = currentTick - node.lastAccessedAt;
  return Math.pow(RECENCY_DECAY, elapsed);
}

/** Get base importance weight by memory type. */
export function getTypeWeight(type: MemoryType): number {
  switch (type) {
    case "characteristic":
      return 0.5;
    case "reflection":
      return 1.0;
    case "player_instruction":
      return 0.9;
    case "observation":
      return 0.7;
    case "plan":
      return 0.6;
    case "conversation":
      return 0.8;
    default:
      return 0.5;
  }
}
