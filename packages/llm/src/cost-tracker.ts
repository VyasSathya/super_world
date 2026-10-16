import { LLMCallType } from "./providers/provider.js";

interface CallRecord {
  calls: number;
  inputTokens: number;
  outputTokens: number;
}

/** Tracks LLM token usage and call counts per agent and call type. */
export class CostTracker {
  private records = new Map<string, Map<LLMCallType, CallRecord>>();

  /** Record a completed LLM call. */
  record(
    agentId: string,
    callType: LLMCallType,
    inputTokens: number,
    outputTokens: number,
  ): void {
    let agentMap = this.records.get(agentId);
    if (!agentMap) {
      agentMap = new Map();
      this.records.set(agentId, agentMap);
    }

    const existing = agentMap.get(callType);
    if (existing) {
      existing.calls++;
      existing.inputTokens += inputTokens;
      existing.outputTokens += outputTokens;
    } else {
      agentMap.set(callType, {
        calls: 1,
        inputTokens,
        outputTokens,
      });
    }
  }

  /** Get cost summary for a specific agent. */
  getAgentCost(agentId: string): {
    totalInputTokens: number;
    totalOutputTokens: number;
    totalCalls: number;
    byCallType: Record<
      string,
      { calls: number; inputTokens: number; outputTokens: number }
    >;
  } {
    const agentMap = this.records.get(agentId);
    if (!agentMap) {
      return {
        totalInputTokens: 0,
        totalOutputTokens: 0,
        totalCalls: 0,
        byCallType: {},
      };
    }

    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let totalCalls = 0;
    const byCallType: Record<
      string,
      { calls: number; inputTokens: number; outputTokens: number }
    > = {};

    for (const [callType, record] of agentMap) {
      totalInputTokens += record.inputTokens;
      totalOutputTokens += record.outputTokens;
      totalCalls += record.calls;
      byCallType[callType] = { ...record };
    }

    return { totalInputTokens, totalOutputTokens, totalCalls, byCallType };
  }

  /** Get total cost across all agents. */
  getTotalCost(): {
    totalInputTokens: number;
    totalOutputTokens: number;
    totalCalls: number;
  } {
    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let totalCalls = 0;

    for (const agentMap of this.records.values()) {
      for (const record of agentMap.values()) {
        totalInputTokens += record.inputTokens;
        totalOutputTokens += record.outputTokens;
        totalCalls += record.calls;
      }
    }

    return { totalInputTokens, totalOutputTokens, totalCalls };
  }

  /** Get call counts grouped by call type across all agents. */
  getCallCounts(): Record<string, number> {
    const counts: Record<string, number> = {};

    for (const agentMap of this.records.values()) {
      for (const [callType, record] of agentMap) {
        counts[callType] = (counts[callType] ?? 0) + record.calls;
      }
    }

    return counts;
  }

  /** Reset all tracking data. */
  reset(): void {
    this.records.clear();
  }
}
