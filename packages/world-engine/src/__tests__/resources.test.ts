import { describe, it, expect } from "vitest";
import {
  addResources,
  subtractResources,
  canAfford,
  clampToStorage,
  emptyBundle,
  bundleTotal,
} from "../economy/resources.js";

describe("resources", () => {
  it("emptyBundle returns an empty object", () => {
    expect(emptyBundle()).toEqual({});
  });

  it("addResources sums two bundles", () => {
    const a = { wood: 10, stone: 5 };
    const b = { wood: 3, metal: 7 };
    const result = addResources(a, b);
    expect(result.wood).toBe(13);
    expect(result.stone).toBe(5);
    expect(result.metal).toBe(7);
  });

  it("subtractResources subtracts b from a", () => {
    const a = { wood: 10, stone: 5 };
    const b = { wood: 3 };
    const result = subtractResources(a, b);
    expect(result.wood).toBe(7);
    expect(result.stone).toBe(5);
  });

  it("canAfford returns true when resources are sufficient", () => {
    expect(canAfford({ wood: 10, stone: 5 }, { wood: 5, stone: 3 })).toBe(true);
  });

  it("canAfford returns false when resources are insufficient", () => {
    expect(canAfford({ wood: 2, stone: 5 }, { wood: 5, stone: 3 })).toBe(false);
  });

  it("canAfford returns false when a resource is missing", () => {
    expect(canAfford({ wood: 10 }, { wood: 5, metal: 3 })).toBe(false);
  });

  it("clampToStorage limits resources to capacity", () => {
    const resources = { wood: 100, stone: 50, food: 20 };
    const capacity = { wood: 80, stone: 60 };
    const result = clampToStorage(resources, capacity);
    expect(result.wood).toBe(80);
    expect(result.stone).toBe(50);
    expect(result.food).toBe(20); // no capacity limit for food
  });

  it("bundleTotal sums all values", () => {
    expect(bundleTotal({ wood: 10, stone: 5, metal: 3 })).toBe(18);
  });

  it("bundleTotal returns 0 for empty bundle", () => {
    expect(bundleTotal({})).toBe(0);
  });
});
