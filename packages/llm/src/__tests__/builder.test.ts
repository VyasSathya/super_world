import { describe, it, expect } from "vitest";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { PromptBuilder } from "../prompts/builder.js";
import type { AgentProfile } from "@super-world/shared";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const templatesDir = join(__dirname, "..", "prompts", "templates");

describe("PromptBuilder", () => {
  it("substitutes variables in templates", async () => {
    const builder = new PromptBuilder(templatesDir);
    builder.withVariables({
      agent_name: "Alice",
      observation: "A wolf appeared nearby",
    });

    const result = await builder.build("perception.importance_scoring");
    expect(result.system).toContain("Alice");
    expect(result.user).toContain("A wolf appeared nearby");
  });

  it("leaves unknown variables as-is", async () => {
    const builder = new PromptBuilder(templatesDir);
    // Don't set any variables, so {{agent_name}} remains
    const result = await builder.build("perception.importance_scoring");
    expect(result.system).toContain("{{agent_name}}");
  });

  it("withAgent sets correct variables", async () => {
    const profile: AgentProfile = {
      id: "agent-1",
      name: "Bob",
      backstory: "A wandering merchant",
      traits: ["clever", "cautious"],
      archetype: "merchant",
      autonomy: "full_auto",
      goals: ["get rich", "find rare items"],
      lifestyle: "Travels between towns",
    };

    const builder = new PromptBuilder(templatesDir);
    builder.withAgent(profile);

    const result = await builder.build("planning.daily_plan");
    expect(result.system).toContain("Bob");
    expect(result.system).toContain("A wandering merchant");
    expect(result.system).toContain("clever, cautious");
    expect(result.system).toContain("get rich, find rare items");
  });

  it("withMemories joins with newlines", async () => {
    const builder = new PromptBuilder(templatesDir);
    builder.withVariables({ agent_name: "Alice" });
    builder.withMemories(["Memory 1", "Memory 2", "Memory 3"]);

    const result = await builder.build("reflection.focal_points");
    expect(result.user).toContain("Memory 1\nMemory 2\nMemory 3");
  });
});
