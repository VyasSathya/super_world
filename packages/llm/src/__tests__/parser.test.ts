import { describe, it, expect } from "vitest";
import {
  parseKeyValue,
  parseNumberList,
  parseYesNo,
  parseConversation,
  parsePlanList,
} from "../prompts/parser.js";

describe("parseKeyValue", () => {
  it("parses normal key-value pairs", () => {
    const result = parseKeyValue("name: Alice\nage: 30\nrole: warrior");
    expect(result).toEqual({ name: "Alice", age: "30", role: "warrior" });
  });

  it("handles values with colons", () => {
    const result = parseKeyValue("time: 10:30 AM");
    expect(result).toEqual({ time: "10:30 AM" });
  });

  it("returns empty object for empty input", () => {
    expect(parseKeyValue("")).toEqual({});
    expect(parseKeyValue("  ")).toEqual({});
  });

  it("skips malformed lines without colons", () => {
    const result = parseKeyValue("name: Alice\nbadline\nage: 30");
    expect(result).toEqual({ name: "Alice", age: "30" });
  });
});

describe("parseNumberList", () => {
  it("parses comma-separated numbers", () => {
    expect(parseNumberList("1, 2, 3, 4")).toEqual([1, 2, 3, 4]);
  });

  it("parses newline-separated numbers", () => {
    expect(parseNumberList("5\n6\n7")).toEqual([5, 6, 7]);
  });

  it("parses mixed separators", () => {
    expect(parseNumberList("1, 2\n3, 4")).toEqual([1, 2, 3, 4]);
  });

  it("skips non-numeric entries", () => {
    expect(parseNumberList("1, abc, 3")).toEqual([1, 3]);
  });

  it("returns empty array for empty input", () => {
    expect(parseNumberList("")).toEqual([]);
    expect(parseNumberList("  ")).toEqual([]);
  });
});

describe("parseYesNo", () => {
  it("parses 'yes' as true", () => {
    expect(parseYesNo("yes")).toBe(true);
  });

  it("parses 'Yes' as true (case insensitive)", () => {
    expect(parseYesNo("Yes")).toBe(true);
  });

  it("parses 'YES' as true", () => {
    expect(parseYesNo("YES")).toBe(true);
  });

  it("parses 'true' as true", () => {
    expect(parseYesNo("true")).toBe(true);
  });

  it("parses 'no' as false", () => {
    expect(parseYesNo("no")).toBe(false);
  });

  it("parses 'false' as false", () => {
    expect(parseYesNo("false")).toBe(false);
  });

  it("returns false for random text", () => {
    expect(parseYesNo("maybe")).toBe(false);
    expect(parseYesNo("")).toBe(false);
    expect(parseYesNo("sure thing")).toBe(false);
  });
});

describe("parseConversation", () => {
  it("parses normal dialog lines", () => {
    const text = "Alice: Hello there!\nBob: Hi Alice, how are you?";
    const result = parseConversation(text);
    expect(result).toEqual([
      { speaker: "Alice", text: "Hello there!" },
      { speaker: "Bob", text: "Hi Alice, how are you?" },
    ]);
  });

  it("skips lines without colons", () => {
    const text = "Alice: Hello\nno colon here\nBob: Hi";
    const result = parseConversation(text);
    expect(result).toEqual([
      { speaker: "Alice", text: "Hello" },
      { speaker: "Bob", text: "Hi" },
    ]);
  });

  it("skips empty lines", () => {
    const text = "Alice: Hello\n\nBob: Hi";
    const result = parseConversation(text);
    expect(result).toHaveLength(2);
  });

  it("returns empty array for empty input", () => {
    expect(parseConversation("")).toEqual([]);
  });
});

describe("parsePlanList", () => {
  it("parses numbered items", () => {
    const text = "1. Gather wood\n2. Build a house\n3. Cook dinner";
    expect(parsePlanList(text)).toEqual([
      "Gather wood",
      "Build a house",
      "Cook dinner",
    ]);
  });

  it("parses items with parenthesis numbering", () => {
    const text = "1) Gather wood\n2) Build a house";
    expect(parsePlanList(text)).toEqual(["Gather wood", "Build a house"]);
  });

  it("parses bullet points", () => {
    const text = "- Gather wood\n- Build a house";
    expect(parsePlanList(text)).toEqual(["Gather wood", "Build a house"]);
  });

  it("parses lines without numbering", () => {
    const text = "Gather wood\nBuild a house";
    expect(parsePlanList(text)).toEqual(["Gather wood", "Build a house"]);
  });

  it("returns empty array for empty input", () => {
    expect(parsePlanList("")).toEqual([]);
  });
});
