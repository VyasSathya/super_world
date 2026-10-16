import { describe, it, expect } from "vitest";
import {
  createConceptNode,
  computeRecency,
  getTypeWeight,
} from "../memory/concept-node.js";

describe("createConceptNode", () => {
  it("creates a proper concept node structure", () => {
    const node = createConceptNode(
      "Alice",
      "saw",
      "Bob",
      "Alice saw Bob walking nearby",
      "observation",
      100,
    );

    expect(node.id).toMatch(/^cn-/);
    expect(node.subject).toBe("Alice");
    expect(node.predicate).toBe("saw");
    expect(node.object).toBe("Bob");
    expect(node.description).toBe("Alice saw Bob walking nearby");
    expect(node.type).toBe("observation");
    expect(node.createdAt).toBe(100);
    expect(node.lastAccessedAt).toBe(100);
    expect(node.embedding).toBeNull();
    expect(node.depth).toBe(0);
    expect(node.sourceIds).toEqual([]);
    expect(node.scored).toBe(false);
    expect(node.importance).toBe(0);
  });

  it("sets importance and scored when importance is provided", () => {
    const node = createConceptNode(
      "Alice",
      "saw",
      "Bob",
      "Alice saw Bob fighting",
      "observation",
      100,
      7,
    );

    expect(node.importance).toBe(7);
    expect(node.scored).toBe(true);
  });

  it("sets depth to 1 for reflections", () => {
    const node = createConceptNode(
      "Alice",
      "reflected",
      "life",
      "Alice reflected on her experiences",
      "reflection",
      100,
      8,
    );

    expect(node.depth).toBe(1);
  });
});

describe("computeRecency", () => {
  it("returns 1.0 when tick equals lastAccessedAt", () => {
    const node = createConceptNode(
      "A",
      "b",
      "C",
      "test",
      "observation",
      100,
      5,
    );
    expect(computeRecency(node, 100)).toBeCloseTo(1.0);
  });

  it("decreases over time", () => {
    const node = createConceptNode(
      "A",
      "b",
      "C",
      "test",
      "observation",
      100,
      5,
    );
    const score1 = computeRecency(node, 110);
    const score2 = computeRecency(node, 200);
    expect(score1).toBeGreaterThan(score2);
    expect(score1).toBeLessThan(1.0);
    expect(score2).toBeLessThan(score1);
  });
});

describe("getTypeWeight", () => {
  it("returns correct weights for each type", () => {
    expect(getTypeWeight("characteristic")).toBe(0.5);
    expect(getTypeWeight("reflection")).toBe(1.0);
    expect(getTypeWeight("player_instruction")).toBe(0.9);
    expect(getTypeWeight("observation")).toBe(0.7);
    expect(getTypeWeight("plan")).toBe(0.6);
    expect(getTypeWeight("conversation")).toBe(0.8);
  });
});
