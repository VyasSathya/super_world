import { describe, it, expect } from "vitest";
import { MemoryStream } from "../memory/memory-stream.js";
import { createConceptNode } from "../memory/concept-node.js";

function makeNode(
  desc: string,
  tick: number,
  type: "observation" | "plan" | "reflection" = "observation",
  importance?: number,
) {
  return createConceptNode("Agent", "did", "thing", desc, type, tick, importance);
}

describe("MemoryStream", () => {
  it("tracks add and size", () => {
    const stream = new MemoryStream();
    expect(stream.size).toBe(0);

    stream.add(makeNode("first", 1, "observation", 3));
    expect(stream.size).toBe(1);

    stream.add(makeNode("second", 2, "observation", 5));
    expect(stream.size).toBe(2);
  });

  it("getRecent returns most recent nodes", () => {
    const stream = new MemoryStream();
    stream.add(makeNode("old", 1, "observation", 1));
    stream.add(makeNode("newer", 10, "observation", 1));
    stream.add(makeNode("newest", 20, "observation", 1));

    const recent = stream.getRecent(2);
    expect(recent).toHaveLength(2);
    expect(recent[0]!.description).toBe("newest");
    expect(recent[1]!.description).toBe("newer");
  });

  it("getUnscored filters correctly", () => {
    const stream = new MemoryStream();
    stream.add(makeNode("scored", 1, "observation", 5)); // scored = true (importance provided)
    stream.add(makeNode("unscored", 2)); // scored = false (no importance)

    const unscored = stream.getUnscored();
    expect(unscored).toHaveLength(1);
    expect(unscored[0]!.description).toBe("unscored");
  });

  it("markScored updates node", () => {
    const stream = new MemoryStream();
    const node = makeNode("test", 1);
    stream.add(node);

    expect(node.scored).toBe(false);
    stream.markScored(node.id, 7);

    const all = stream.getAll();
    expect(all[0]!.scored).toBe(true);
    expect(all[0]!.importance).toBe(7);
  });

  it("prunePlans removes expired plans", () => {
    const stream = new MemoryStream();
    const plan = makeNode("old plan", 1, "plan", 3);
    plan.expiresAt = 50;
    stream.add(plan);

    const validPlan = makeNode("valid plan", 1, "plan", 3);
    validPlan.expiresAt = 200;
    stream.add(validPlan);

    stream.add(makeNode("observation", 1, "observation", 1));

    expect(stream.size).toBe(3);
    stream.prunePlans(100);
    expect(stream.size).toBe(2);
  });

  it("searchByKeyword finds matches", () => {
    const stream = new MemoryStream();
    stream.add(makeNode("Alice saw Bob at the market", 1, "observation", 3));
    stream.add(makeNode("Charlie went to the forest", 2, "observation", 3));
    stream.add(makeNode("Alice bought apples at the market", 3, "observation", 3));

    const results = stream.searchByKeyword("market");
    expect(results).toHaveLength(2);
  });

  it("getByType filters by type", () => {
    const stream = new MemoryStream();
    stream.add(makeNode("obs1", 1, "observation", 1));
    stream.add(makeNode("plan1", 2, "plan", 2));
    stream.add(makeNode("obs2", 3, "observation", 1));

    const obs = stream.getByType("observation");
    expect(obs).toHaveLength(2);
    const plans = stream.getByType("plan");
    expect(plans).toHaveLength(1);
  });

  it("touch updates lastAccessedAt", () => {
    const stream = new MemoryStream();
    const node = makeNode("test", 10, "observation", 5);
    stream.add(node);

    expect(node.lastAccessedAt).toBe(10);
    stream.touch(node.id, 50);
    expect(node.lastAccessedAt).toBe(50);
  });

  it("sumRecentImportance sums correctly", () => {
    const stream = new MemoryStream();
    stream.add(makeNode("a", 10, "observation", 3));
    stream.add(makeNode("b", 20, "observation", 5));
    stream.add(makeNode("c", 30, "observation", 7));

    expect(stream.sumRecentImportance(15)).toBe(12); // 5 + 7
    expect(stream.sumRecentImportance(25)).toBe(7); // only c
  });
});
