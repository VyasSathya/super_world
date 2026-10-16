import type { LLMResponse } from "./providers/provider.js";

interface CacheEntry {
  value: LLMResponse;
  expiresAt: number;
}

/** Simple string hash function (djb2). */
function hashString(str: string): string {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 33) ^ str.charCodeAt(i);
  }
  return (hash >>> 0).toString(36);
}

/** In-memory LRU cache for LLM responses. */
export class LLMCache {
  private entries = new Map<string, CacheEntry>();
  private maxSize: number;
  private ttlMs: number;
  private hitCount = 0;
  private missCount = 0;

  constructor(maxSize = 500, ttlMs = 5 * 60 * 1000) {
    this.maxSize = maxSize;
    this.ttlMs = ttlMs;
  }

  /** Generate a cache key from prompt content and temperature. */
  makeKey(system: string, user: string, temperature: number): string {
    return hashString(`${system}|${user}|${temperature}`);
  }

  /** Get a cached response, returning null if expired or missing. */
  get(key: string): LLMResponse | null {
    const entry = this.entries.get(key);
    if (!entry) {
      this.missCount++;
      return null;
    }

    if (Date.now() > entry.expiresAt) {
      this.entries.delete(key);
      this.missCount++;
      return null;
    }

    // Move to end for LRU ordering
    this.entries.delete(key);
    this.entries.set(key, entry);
    this.hitCount++;
    return entry.value;
  }

  /** Store a response in the cache, evicting oldest if at capacity. */
  set(key: string, value: LLMResponse): void {
    // If key already exists, delete it so it moves to the end
    if (this.entries.has(key)) {
      this.entries.delete(key);
    }

    // Evict oldest entry if at capacity
    if (this.entries.size >= this.maxSize) {
      const oldestKey = this.entries.keys().next().value!;
      this.entries.delete(oldestKey);
    }

    this.entries.set(key, {
      value,
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  /** Check if a key exists and is not expired. */
  has(key: string): boolean {
    const entry = this.entries.get(key);
    if (!entry) return false;
    if (Date.now() > entry.expiresAt) {
      this.entries.delete(key);
      return false;
    }
    return true;
  }

  /** Clear all cached entries and reset stats. */
  clear(): void {
    this.entries.clear();
    this.hitCount = 0;
    this.missCount = 0;
  }

  /** Get cache statistics. */
  stats(): { size: number; maxSize: number; hits: number; misses: number } {
    return {
      size: this.entries.size,
      maxSize: this.maxSize,
      hits: this.hitCount,
      misses: this.missCount,
    };
  }
}
