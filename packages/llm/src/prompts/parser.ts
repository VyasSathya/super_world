/** Parse "key: value" lines into a Record. */
export function parseKeyValue(text: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!text.trim()) return result;

  const lines = text.split("\n");
  for (const line of lines) {
    const colonIndex = line.indexOf(":");
    if (colonIndex === -1) continue;
    const key = line.slice(0, colonIndex).trim();
    const value = line.slice(colonIndex + 1).trim();
    if (key) {
      result[key] = value;
    }
  }
  return result;
}

/** Parse a list of numbers (comma or newline separated). */
export function parseNumberList(text: string): number[] {
  if (!text.trim()) return [];

  const tokens = text
    .split(/[,\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const numbers: number[] = [];
  for (const token of tokens) {
    const num = Number(token);
    if (!isNaN(num)) {
      numbers.push(num);
    }
  }
  return numbers;
}

/** Parse yes/no/true/false response. Default: false. */
export function parseYesNo(text: string): boolean {
  const normalized = text.trim().toLowerCase();
  return normalized === "yes" || normalized === "true";
}

/** Parse conversation format: "Name: dialog text" lines. */
export function parseConversation(
  text: string,
): Array<{ speaker: string; text: string }> {
  if (!text.trim()) return [];

  const lines = text.split("\n").filter((l) => l.trim());
  const result: Array<{ speaker: string; text: string }> = [];

  for (const line of lines) {
    const colonIndex = line.indexOf(":");
    if (colonIndex === -1) continue;
    const speaker = line.slice(0, colonIndex).trim();
    const dialog = line.slice(colonIndex + 1).trim();
    if (speaker && dialog) {
      result.push({ speaker, text: dialog });
    }
  }
  return result;
}

/** Parse numbered plan list: "1. Do something\n2. Do another" */
export function parsePlanList(text: string): string[] {
  if (!text.trim()) return [];

  const lines = text.split("\n").filter((l) => l.trim());
  const result: string[] = [];

  for (const line of lines) {
    // Strip leading number + period/parenthesis, or bullet points
    const cleaned = line.replace(/^\s*(?:\d+[.)]\s*|[-*]\s*)/, "").trim();
    if (cleaned) {
      result.push(cleaned);
    }
  }
  return result;
}
