import { describe, it, expect, beforeEach, vi } from "vitest";
import { LLMCache } from "../cache.js";
import type { LLMResponse } from "../providers/provider.js";

function makeResponse(content: string): LLMResponse {
  return { content, inputTokens: 10, outputTokens: 5, cached: false };
}

describe("LLMCache", () => {
  let cache: LLMCache;

  beforeEach(() => {
    cache = new LLMCache(3, 60_000); // small size, 1 minute TTL
  });

  it("stores and retrieves values", () => {
    const key = cache.makeKey("sys", "user", 0.5);
    const response = makeResponse("hello");
    cache.set(key, response);

    const result = cache.get(key);
    expect(result).toEqual(response);
  });

  it("returns null for missing keys", () => {
    expect(cache.get("nonexistent")).toBeNull();
  });

  it("evicts oldest entry when maxSize exceeded", () => {
    const k1 = cache.makeKey("a", "1", 0.1);
    const k2 = cache.makeKey("b", "2", 0.2);
    const k3 = cache.makeKey("c", "3", 0.3);
    const k4 = cache.makeKey("d", "4", 0.4);

    cache.set(k1, makeResponse("r1"));
    cache.set(k2, makeResponse("r2"));
    cache.set(k3, makeResponse("r3"));
    // Cache is full (3 entries), adding a 4th should evict k1
    cache.set(k4, makeResponse("r4"));

    expect(cache.get(k1)).toBeNull(); // evicted
    expect(cache.get(k2)).not.toBeNull();
    expect(cache.get(k4)).not.toBeNull();
  });

  it("expires entries after TTL", () => {
    vi.useFakeTimers();
    const shortCache = new LLMCache(10, 1000); // 1 second TTL
    const key = shortCache.makeKey("sys", "user", 0.5);
    shortCache.set(key, makeResponse("hello"));

    expect(shortCache.get(key)).not.toBeNull();

    vi.advanceTimersByTime(1500); // advance past TTL
    expect(shortCache.get(key)).toBeNull();

    vi.useRealTimers();
  });

  it("tracks hit and miss statistics", () => {
    const key = cache.makeKey("sys", "user", 0.5);
    cache.set(key, makeResponse("hello"));

    cache.get(key); // hit
    cache.get(key); // hit
    cache.get("missing"); // miss

    const s = cache.stats();
    expect(s.hits).toBe(2);
    expect(s.misses).toBe(1);
    expect(s.size).toBe(1);
    expect(s.maxSize).toBe(3);
  });

  it("clear resets everything", () => {
    const key = cache.makeKey("sys", "user", 0.5);
    cache.set(key, makeResponse("hello"));
    cache.get(key);

    cache.clear();

    const s = cache.stats();
    expect(s.size).toBe(0);
    expect(s.hits).toBe(0);
    expect(s.misses).toBe(0);
    expect(cache.get(key)).toBeNull();
  });

  it("has() returns correct status", () => {
    const key = cache.makeKey("sys", "user", 0.5);
    expect(cache.has(key)).toBe(false);

    cache.set(key, makeResponse("hello"));
    expect(cache.has(key)).toBe(true);
  });
});
