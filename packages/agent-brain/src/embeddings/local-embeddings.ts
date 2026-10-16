/** Local embeddings using @xenova/transformers with all-MiniLM-L6-v2. */
export class LocalEmbeddings {
  private pipelineFn: any = null;
  private cache: Map<string, number[]> = new Map();
  private loading: Promise<void> | null = null;

  /** Initialize the embedding model (lazy load). */
  private async ensureLoaded(): Promise<void> {
    if (this.pipelineFn) return;
    if (this.loading) {
      await this.loading;
      return;
    }
    this.loading = (async () => {
      const { pipeline } = await import("@xenova/transformers");
      this.pipelineFn = await pipeline(
        "feature-extraction",
        "Xenova/all-MiniLM-L6-v2",
      );
    })();
    await this.loading;
  }

  /** Embed a single text string. */
  async embed(text: string): Promise<number[]> {
    const cached = this.cache.get(text);
    if (cached) return cached;

    await this.ensureLoaded();
    const output = await this.pipelineFn(text, {
      pooling: "mean",
      normalize: true,
    });
    const embedding = Array.from(output.data as Float32Array) as number[];
    this.cache.set(text, embedding);
    return embedding;
  }

  /** Embed multiple texts. */
  async embedBatch(texts: string[]): Promise<number[][]> {
    const results: number[][] = [];
    for (const text of texts) {
      results.push(await this.embed(text));
    }
    return results;
  }

  /** Get cache stats. */
  getCacheSize(): number {
    return this.cache.size;
  }

  /** Clear the cache. */
  clearCache(): void {
    this.cache.clear();
  }
}
