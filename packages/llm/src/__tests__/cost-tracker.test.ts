import { describe, it, expect, beforeEach } from "vitest";
import { CostTracker } from "../cost-tracker.js";
import { LLMCallType } from "../providers/provider.js";

describe("CostTracker", () => {
  let tracker: CostTracker;

  beforeEach(() => {
    tracker = new CostTracker();
  });

  it("records a single entry", () => {
    tracker.record("agent-1", LLMCallType.conversation, 100, 50);
    const cost = tracker.getAgentCost("agent-1");
    expect(cost.totalInputTokens).toBe(100);
    expect(cost.totalOutputTokens).toBe(50);
    expect(cost.totalCalls).toBe(1);
  });

  it("records multiple entries for the same agent", () => {
    tracker.record("agent-1", LLMCallType.conversation, 100, 50);
    tracker.record("agent-1", LLMCallType.conversation, 200, 80);
    tracker.record("agent-1", LLMCallType.plan_long_term, 150, 60);

    const cost = tracker.getAgentCost("agent-1");
    expect(cost.totalInputTokens).toBe(450);
    expect(cost.totalOutputTokens).toBe(190);
    expect(cost.totalCalls).toBe(3);
  });

  it("aggregates by call type in getAgentCost", () => {
    tracker.record("agent-1", LLMCallType.conversation, 100, 50);
    tracker.record("agent-1", LLMCallType.conversation, 200, 80);

    const cost = tracker.getAgentCost("agent-1");
    expect(cost.byCallType[LLMCallType.conversation]).toEqual({
      calls: 2,
      inputTokens: 300,
      outputTokens: 130,
    });
  });

  it("returns zero cost for unknown agent", () => {
    const cost = tracker.getAgentCost("unknown");
    expect(cost.totalInputTokens).toBe(0);
    expect(cost.totalOutputTokens).toBe(0);
    expect(cost.totalCalls).toBe(0);
  });

  it("getTotalCost aggregates across agents", () => {
    tracker.record("agent-1", LLMCallType.conversation, 100, 50);
    tracker.record("agent-2", LLMCallType.plan_long_term, 200, 80);

    const total = tracker.getTotalCost();
    expect(total.totalInputTokens).toBe(300);
    expect(total.totalOutputTokens).toBe(130);
    expect(total.totalCalls).toBe(2);
  });

  it("getCallCounts groups by call type", () => {
    tracker.record("agent-1", LLMCallType.conversation, 100, 50);
    tracker.record("agent-2", LLMCallType.conversation, 200, 80);
    tracker.record("agent-1", LLMCallType.plan_long_term, 150, 60);

    const counts = tracker.getCallCounts();
    expect(counts[LLMCallType.conversation]).toBe(2);
    expect(counts[LLMCallType.plan_long_term]).toBe(1);
  });

  it("reset clears all data", () => {
    tracker.record("agent-1", LLMCallType.conversation, 100, 50);
    tracker.reset();

    const total = tracker.getTotalCost();
    expect(total.totalCalls).toBe(0);
    expect(total.totalInputTokens).toBe(0);

    const cost = tracker.getAgentCost("agent-1");
    expect(cost.totalCalls).toBe(0);
  });
});
