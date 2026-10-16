import { readFile } from "fs/promises";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import yaml from "js-yaml";
import type { AgentProfile } from "@super-world/shared";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const DEFAULT_TEMPLATES_DIR = join(__dirname, "templates");

/** Builds LLM prompts from YAML templates with variable substitution. */
export class PromptBuilder {
  private templatesDir: string;
  private variables: Record<string, string> = {};

  constructor(templatesDir?: string) {
    this.templatesDir = templatesDir ?? DEFAULT_TEMPLATES_DIR;
  }

  /** Load a YAML template file and extract a named section. */
  async loadTemplate(
    name: string,
  ): Promise<{ system: string; user: string }> {
    const [fileName, sectionName] = name.includes("/")
      ? name.split("/")
      : name.includes(".")
        ? [name.split(".")[0], name.split(".")[1]]
        : [name, name];

    const filePath = join(this.templatesDir, `${fileName}.yaml`);
    const content = await readFile(filePath, "utf-8");
    const parsed = yaml.load(content) as Record<
      string,
      { system: string; user: string }
    >;

    const section = parsed[sectionName!];
    if (!section) {
      throw new Error(
        `Template section "${sectionName}" not found in ${fileName}.yaml`,
      );
    }

    return { system: section.system, user: section.user };
  }

  /** Store agent profile variables for substitution. */
  withAgent(profile: AgentProfile): this {
    this.variables["agent_name"] = profile.name;
    this.variables["backstory"] = profile.backstory;
    this.variables["traits"] = profile.traits.join(", ");
    this.variables["goals"] = profile.goals.join(", ");
    this.variables["lifestyle"] = profile.lifestyle;
    this.variables["archetype"] = profile.archetype;
    return this;
  }

  /** Store world context for substitution. */
  withWorld(context: string): this {
    this.variables["world_context"] = context;
    return this;
  }

  /** Store current observation for substitution. */
  withObservation(observation: string): this {
    this.variables["observation"] = observation;
    return this;
  }

  /** Store retrieved memories for substitution. */
  withMemories(memories: string[]): this {
    this.variables["memories"] = memories.join("\n");
    this.variables["recent_memories"] = memories.join("\n");
    this.variables["relevant_memories"] = memories.join("\n");
    return this;
  }

  /** Store arbitrary variables for substitution. */
  withVariables(vars: Record<string, string>): this {
    Object.assign(this.variables, vars);
    return this;
  }

  /** Load a template and substitute all variables. */
  async build(
    templateName: string,
  ): Promise<{ system: string; user: string }> {
    const template = await this.loadTemplate(templateName);
    return {
      system: this.replaceVariables(template.system),
      user: this.replaceVariables(template.user),
    };
  }

  /** Replace all {{variable}} placeholders with stored values. */
  private replaceVariables(text: string): string {
    return text.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
      return this.variables[key] ?? `{{${key}}}`;
    });
  }
}
