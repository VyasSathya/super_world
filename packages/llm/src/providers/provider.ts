/** Types of LLM calls, each with its own temperature setting. */
export enum LLMCallType {
  importance_scoring = "importance_scoring",
  plan_long_term = "plan_long_term",
  plan_short_term = "plan_short_term",
  conversation = "conversation",
  reflection_insight = "reflection_insight",
  reflection_focal = "reflection_focal",
  command_parse = "command_parse",
  observation_summary = "observation_summary",
}

/** Temperature settings per call type — deterministic tasks get low temp, creative tasks get higher. */
export const TEMPERATURE_BY_CALL_TYPE: Record<LLMCallType, number> = {
  [LLMCallType.importance_scoring]: 0.1,
  [LLMCallType.plan_long_term]: 0.7,
  [LLMCallType.plan_short_term]: 0.5,
  [LLMCallType.conversation]: 0.8,
  [LLMCallType.reflection_insight]: 0.7,
  [LLMCallType.reflection_focal]: 0.3,
  [LLMCallType.command_parse]: 0.1,
  [LLMCallType.observation_summary]: 0.3,
};

/** Request to an LLM provider. */
export interface LLMRequest {
  system: string;
  user: string;
  callType: LLMCallType;
  maxTokens?: number;
  agentId?: string;
}

/** Response from an LLM provider. */
export interface LLMResponse {
  content: string;
  inputTokens: number;
  outputTokens: number;
  cached: boolean;
}

/** Abstract LLM provider interface. */
export interface LLMProvider {
  complete(request: LLMRequest): Promise<LLMResponse>;
  name: string;
}
