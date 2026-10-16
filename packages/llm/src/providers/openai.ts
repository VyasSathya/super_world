import OpenAI from "openai";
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

/** OpenAI-compatible LLM provider (works with OpenAI, Moonshot, etc). */
export class OpenAIProvider implements LLMProvider {
  readonly name: string;
  private client: OpenAI;
  private model: string;

  constructor(apiKey: string, model = "gpt-4o-mini", baseURL?: string, name = "openai") {
    this.client = new OpenAI({ apiKey, baseURL });
    this.model = model;
    this.name = name;
  }

  async complete(request: LLMRequest): Promise<LLMResponse> {
    const temperature = TEMPERATURE_BY_CALL_TYPE[request.callType];
    const maxTokens = request.maxTokens ?? 1024;

    let lastError: unknown;
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const response = await this.client.chat.completions.create({
          model: this.model,
          max_tokens: maxTokens,
          temperature,
          messages: [
            { role: "system", content: request.system },
            { role: "user", content: request.user },
          ],
        });

        const choice = response.choices[0];
        const content = choice?.message?.content ?? "";

        return {
          content,
          inputTokens: response.usage?.prompt_tokens ?? 0,
          outputTokens: response.usage?.completion_tokens ?? 0,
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
