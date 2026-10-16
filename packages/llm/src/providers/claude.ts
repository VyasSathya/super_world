import Anthropic from "@anthropic-ai/sdk";
import {
  TEMPERATURE_BY_CALL_TYPE,
  type LLMProvider,
  type LLMRequest,
  type LLMResponse,
} from "./provider.js";

const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 2000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Anthropic Claude LLM provider. */
export class ClaudeProvider implements LLMProvider {
  readonly name = "claude";
  private client: Anthropic;
  private model: string;

  constructor(apiKey: string, model = "claude-sonnet-4-20250514") {
    this.client = new Anthropic({ apiKey });
    this.model = model;
  }

  async complete(request: LLMRequest): Promise<LLMResponse> {
    const temperature = TEMPERATURE_BY_CALL_TYPE[request.callType];
    const maxTokens = request.maxTokens ?? 1024;

    let lastError: unknown;
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const response = await this.client.messages.create({
          model: this.model,
          max_tokens: maxTokens,
          temperature,
          system: request.system,
          messages: [{ role: "user", content: request.user }],
        });

        const textBlock = response.content.find((b) => b.type === "text");
        const content = textBlock ? textBlock.text : "";

        return {
          content,
          inputTokens: response.usage.input_tokens,
          outputTokens: response.usage.output_tokens,
          cached: false,
        };
      } catch (error) {
        lastError = error;
        if (attempt < MAX_RETRIES) {
          await sleep(RETRY_DELAY_MS);
        }
      }
    }

    throw lastError;
  }
}
