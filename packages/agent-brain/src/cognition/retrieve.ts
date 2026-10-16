import type { RetrievalResult, ConceptNode } from "@super-world/shared";
import { retrieveTopK } from "../memory/retrieval.js";

export interface RetrievalContext {
  query: string;
  memories: ConceptNode[];
  currentTick: number;
  embedQuery: (text: string) => Promise<number[]>;
  topK?: number;
}

/** Retrieve relevant memories for a query. */
export async function retrieveRelevant(
  ctx: RetrievalContext,
): Promise<RetrievalResult[]> {
  const queryEmbedding = await ctx.embedQuery(ctx.query);
  return retrieveTopK(
    ctx.memories,
    ctx.currentTick,
    queryEmbedding,
    ctx.topK,
  );
}
