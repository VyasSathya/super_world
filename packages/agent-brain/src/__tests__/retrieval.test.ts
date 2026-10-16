import { describe, it, expect } from "vitest";
import { scoreMemory, retrieveTopK } from "../memory/retrieval.js";
import { createConceptNode } from "../memory/concept-node.js";

function makeNodeWithEmbedding(
  desc: string,
  tick: number,
  importance: number,
  embedding: number[] | null,
) {
  const node = createConceptNode(
    "Agent",
    "did",
    "thing",
    desc,
    "observation",
    tick,
    importance,
  );
  node.embedding = embedding;
  return node;
}

describe("scoreMemory", () => {
  it("scores with all components", () => {
    const node = makeNodeWithEmbedding("test", 100, 5, [1, 0, 0]);
    const result = scoreMemory(node, 100, [1, 0, 0]);

    expect(result.recencyScore).toBeCloseTo(1.0);
    expect(result.importanceScore).toBeCloseTo(0.5);
    expect(result.relevanceScore).toBeCloseTo(1.0);
    expect(result.score).toBeGreaterThan(0);
  });

  it("handles null embeddings (relevance = 0)", () => {
    const node = makeNodeWithEmbedding("test", 100, 5, null);
    const result = scoreMemory(node, 100, [1, 0, 0]);

    expect(result.relevanceScore).toBe(0);
    expect(result.recencyScore).toBeCloseTo(1.0);
    expect(result.importanceScore).toBeCloseTo(0.5);
  });

  it("handles null query embedding (relevance = 0)", () => {
    const node = makeNodeWithEmbedding("test", 100, 5, [1, 0, 0]);
    const result = scoreMemory(node, 100, null);

    expect(result.relevanceScore).toBe(0);
  });
});

describe("retrieveTopK", () => {
  it("returns correct order by score", () => {
    const nodes = [
      makeNodeWithEmbedding("low", 10, 1, [0, 1, 0]),
      makeNodeWithEmbedding("high", 100, 10, [1, 0, 0]),
      makeNodeWithEmbedding("mid", 50, 5, [0.5, 0.5, 0]),
    ];

    const results = retrieveTopK(nodes, 100, [1, 0, 0], 3);

    expect(results).toHaveLength(3);
    // First result should be "high" (most recent, highest importance, best relevance)
    expect(results[0]!.node.description).toBe("high");
    // Scores should be normalized to 0-1
    expect(results[0]!.score).toBeCloseTo(1.0);
    expect(results[results.length - 1]!.score).toBeCloseTo(0.0);
  });

  it("limits to k results", () => {
    const nodes = [
      makeNodeWithEmbedding("a", 100, 5, null),
      makeNodeWithEmbedding("b", 100, 5, null),
      makeNodeWithEmbedding("c", 100, 5, null),
    ];

    const results = retrieveTopK(nodes, 100, null, 2);
    expect(results).toHaveLength(2);
  });

  it("handles empty nodes list", () => {
    const results = retrieveTopK([], 100, null);
    expect(results).toHaveLength(0);
  });
});
