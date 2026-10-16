import type { ConceptNode, RetrievalResult } from "@super-world/shared";
import { RETRIEVAL_WEIGHTS, RETRIEVAL_TOP_K } from "@super-world/shared";
import { computeRecency } from "./concept-node.js";
import { cosineSimilarity } from "../embeddings/cosine-similarity.js";

/** Score a single memory against a query. */
export function scoreMemory(
  node: ConceptNode,
  currentTick: number,
  queryEmbedding: number[] | null,
  weights: typeof RETRIEVAL_WEIGHTS = RETRIEVAL_WEIGHTS,
): RetrievalResult {
  const recencyScore = computeRecency(node, currentTick);
  const importanceScore = node.importance / 10;

  let relevanceScore = 0;
  if (queryEmbedding && node.embedding) {
    relevanceScore = cosineSimilarity(node.embedding, queryEmbedding);
  }

  const score =
    recencyScore * weights.recency +
    importanceScore * weights.importance +
    relevanceScore * weights.relevance;

  return { node, score, recencyScore, importanceScore, relevanceScore };
}

/** Retrieve top K memories sorted by combined score. */
export function retrieveTopK(
  nodes: ConceptNode[],
  currentTick: number,
  queryEmbedding: number[] | null,
  k: number = RETRIEVAL_TOP_K,
  weights: typeof RETRIEVAL_WEIGHTS = RETRIEVAL_WEIGHTS,
): RetrievalResult[] {
  const results = nodes.map((n) =>
    scoreMemory(n, currentTick, queryEmbedding, weights),
  );

  results.sort((a, b) => b.score - a.score);

  const topResults = results.slice(0, k);

  // Normalize scores to 0-1 range
  if (topResults.length > 0) {
    const maxScore = topResults[0]!.score;
    const minScore = topResults[topResults.length - 1]!.score;
    const range = maxScore - minScore;

    if (range > 0) {
      for (const r of topResults) {
        r.score = (r.score - minScore) / range;
      }
    } else {
      for (const r of topResults) {
        r.score = 1.0;
      }
    }
  }

  return topResults;
}
