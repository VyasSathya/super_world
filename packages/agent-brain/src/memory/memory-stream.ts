import type { ConceptNode, MemoryType } from "@super-world/shared";

export class MemoryStream {
  private nodes: ConceptNode[] = [];

  /** Add a memory node. */
  add(node: ConceptNode): void {
    this.nodes.push(node);
  }

  /** Get all unscored memories. */
  getUnscored(): ConceptNode[] {
    return this.nodes.filter((n) => !n.scored);
  }

  /** Get most recent N memories. */
  getRecent(n: number): ConceptNode[] {
    return this.nodes
      .slice()
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, n);
  }

  /** Get all memories of a specific type. */
  getByType(type: MemoryType): ConceptNode[] {
    return this.nodes.filter((n) => n.type === type);
  }

  /** Get all memories (for scoring/retrieval). */
  getAll(): ConceptNode[] {
    return this.nodes.slice();
  }

  /** Sum importance of recent memories (since lastTick). */
  sumRecentImportance(sinceTick: number): number {
    return this.nodes
      .filter((n) => n.createdAt >= sinceTick)
      .reduce((sum, n) => sum + n.importance, 0);
  }

  /** Remove expired plan nodes. */
  prunePlans(currentTick: number): void {
    this.nodes = this.nodes.filter(
      (n) =>
        n.type !== "plan" ||
        n.expiresAt === undefined ||
        n.expiresAt > currentTick,
    );
  }

  /** Get count. */
  get size(): number {
    return this.nodes.length;
  }

  /** Mark a node as scored. */
  markScored(nodeId: string, importance: number): void {
    const node = this.nodes.find((n) => n.id === nodeId);
    if (node) {
      node.importance = importance;
      node.scored = true;
    }
  }

  /** Update last accessed tick (for recency). */
  touch(nodeId: string, currentTick: number): void {
    const node = this.nodes.find((n) => n.id === nodeId);
    if (node) {
      node.lastAccessedAt = currentTick;
    }
  }

  /** Search by keyword (simple substring match). */
  searchByKeyword(keyword: string): ConceptNode[] {
    const lower = keyword.toLowerCase();
    return this.nodes.filter(
      (n) => n.description.toLowerCase().includes(lower),
    );
  }
}
