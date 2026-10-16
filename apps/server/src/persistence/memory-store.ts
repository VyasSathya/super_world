import type { SQLiteDatabase } from "./database.js";
import type { ConceptNode, AgentState, AgentProfile, AgentCognitiveState } from "@super-world/shared";

/**
 * Persistence store for agent memories (ConceptNode) and agent states (AgentState).
 * Delegates to SQLiteDatabase's granular save/load methods.
 */
export class MemoryStore {
  private db: SQLiteDatabase;

  constructor(db: SQLiteDatabase) {
    this.db = db;
  }

  /** Save all memories for an agent. */
  saveMemories(agentId: string, memories: ConceptNode[]): void {
    for (const memory of memories) {
      this.db.saveMemory(agentId, memory);
    }
  }

  /** Load all memories for an agent. */
  loadMemories(agentId: string): ConceptNode[] {
    return this.db.getMemories(agentId) as ConceptNode[];
  }

  /** Save an agent's profile and cognitive state. */
  saveAgentState(state: AgentState): void {
    this.db.saveAgentState({
      characterId: state.characterId,
      profile: state.profile,
      cognitive: state.cognitive,
    });
  }

  /** Load an agent state by character ID. */
  loadAgentState(characterId: string): AgentState | null {
    const data = this.db.loadAgentState(characterId);
    if (!data) return null;
    return {
      characterId: data.characterId,
      profile: data.profile as AgentProfile,
      cognitive: data.cognitive as AgentCognitiveState,
    };
  }

  /** Load all persisted agent states. */
  getAllAgentStates(): AgentState[] {
    return this.db.getAllAgentStates().map((data) => ({
      characterId: data.characterId,
      profile: data.profile as AgentProfile,
      cognitive: data.cognitive as AgentCognitiveState,
    }));
  }
}
