import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { unlinkSync, existsSync } from "node:fs";
import { SQLiteDatabase } from "../persistence/database.js";
import { WorldStore } from "../persistence/world-store.js";
import { MemoryStore } from "../persistence/memory-store.js";
import { World, Character, createResourceNode } from "@super-world/world-engine";
import type { ConceptNode, AgentState } from "@super-world/shared";

const TEST_DB_PATH = "data/test_persistence.db";

describe("SQLiteDatabase", () => {
  let db: SQLiteDatabase;

  beforeEach(() => {
    if (existsSync(TEST_DB_PATH)) unlinkSync(TEST_DB_PATH);
    db = new SQLiteDatabase(TEST_DB_PATH);
  });

  afterEach(() => {
    db.close();
    if (existsSync(TEST_DB_PATH)) unlinkSync(TEST_DB_PATH);
  });

  it("saves and loads world state", () => {
    db.saveWorldState(100, 14.5, 3);
    const state = db.loadWorldState();
    expect(state).not.toBeNull();
    expect(state!.tick).toBe(100);
    expect(state!.gameTime).toBe(14.5);
    expect(state!.gameDay).toBe(3);
  });

  it("returns null for missing world state", () => {
    expect(db.loadWorldState()).toBeNull();
  });

  it("saves and loads characters", () => {
    db.saveCharacter({
      id: "char-1",
      name: "Test Hero",
      position: { col: 10, row: 20 },
      teamColor: "blue",
      stats: { maxHp: 100, currentHp: 80, attack: 10, defense: 5, speed: 1, gatherRate: 1, craftRate: 1, buildRate: 1 },
      skills: { combat: { type: "combat", level: 3, currentXp: 50, xpToNextLevel: 200 } },
      inventory: { slots: [], maxSlots: 20 },
      alive: true,
      spriteId: "Blue/Warrior",
      animationState: "idle",
    });

    const chars = db.getCharactersDeserialized();
    expect(chars).toHaveLength(1);
    expect(chars[0].id).toBe("char-1");
    expect(chars[0].name).toBe("Test Hero");
    expect(chars[0].position).toEqual({ col: 10, row: 20 });
    expect(chars[0].alive).toBe(true);
  });

  it("saves and loads buildings", () => {
    db.saveBuilding({
      id: "building_1",
      definitionId: "farm",
      ownerId: "char-1",
      plotId: "plot_1",
      position: { col: 5, row: 5 },
      level: 2,
      hitPoints: 200,
      constructionProgress: 1.0,
      constructed: true,
      teamColor: "blue",
    });

    const buildings = db.getBuildings();
    expect(buildings).toHaveLength(1);
    expect(buildings[0].definitionId).toBe("farm");
    expect(buildings[0].constructed).toBe(true);
    expect(buildings[0].level).toBe(2);
  });

  it("saves and loads plots", () => {
    db.savePlot({
      id: "plot_1",
      ownerId: "char-1",
      origin: { col: 0, row: 0 },
      width: 16,
      height: 16,
      defenseScore: 10,
      storageCapacity: { wood: 100, stone: 50 },
      storedResources: { wood: 30 },
    });

    const plots = db.getPlots();
    expect(plots).toHaveLength(1);
    expect(plots[0].width).toBe(16);
    expect(plots[0].storageCapacity).toEqual({ wood: 100, stone: 50 });
  });

  it("saves and loads memories with embeddings", () => {
    const embedding = [0.1, 0.2, 0.3, 0.4, 0.5];
    db.saveMemory("agent-1", {
      id: "mem-1",
      type: "observation",
      subject: "Hero",
      predicate: "saw",
      object: "tree",
      description: "Hero saw a large oak tree",
      importance: 3,
      embedding,
      createdAt: 100,
      lastAccessedAt: 100,
      scored: true,
      depth: 0,
      sourceIds: [],
    });

    const memories = db.getMemories("agent-1");
    expect(memories).toHaveLength(1);
    expect(memories[0].description).toBe("Hero saw a large oak tree");
    expect(memories[0].importance).toBe(3);
    expect(memories[0].scored).toBe(true);
    // Embeddings should round-trip (Float32 precision)
    expect(memories[0].embedding).toHaveLength(5);
    expect(memories[0].embedding![0]).toBeCloseTo(0.1, 5);
  });

  it("saves and loads players", async () => {
    await db.savePlayer("player-1", {
      name: "TestPlayer",
      channels: [{ channelType: "websocket", externalId: "ws-123", displayName: "Test" }],
      characterIds: ["char-1"],
      activeCharacterId: "char-1",
      sessionIds: ["session-1"],
      createdAt: Date.now(),
      lastOnlineAt: Date.now(),
    });

    const player = db.getPlayer("player-1");
    expect(player).not.toBeNull();
    expect(player!.name).toBe("TestPlayer");
    expect(player!.characterIds).toEqual(["char-1"]);
  });

  it("saves and loads world objects", () => {
    db.saveWorldObject({
      id: "tree-1",
      type: "resource_node",
      name: "Oak Tree",
      position: { col: 5, row: 5 },
      blocking: true,
      spriteId: "Tree",
      resourceType: "wood",
      resourceAmount: 10,
      maxResourceAmount: 10,
      depleted: false,
      respawnTicksRemaining: 0,
    });

    const objects = db.getWorldObjects();
    expect(objects).toHaveLength(1);
    expect(objects[0].name).toBe("Oak Tree");
    expect(objects[0].resourceType).toBe("wood");
    expect(objects[0].depleted).toBe(false);
  });

  it("deletes characters", () => {
    db.saveCharacter({
      id: "char-del",
      name: "Delete Me",
      position: { col: 0, row: 0 },
      teamColor: "red",
      stats: {},
      skills: {},
      inventory: { slots: [], maxSlots: 10 },
      alive: true,
    });
    expect(db.getCharactersDeserialized()).toHaveLength(1);
    db.deleteCharacter("char-del");
    expect(db.getCharactersDeserialized()).toHaveLength(0);
  });
});

describe("WorldStore", () => {
  let db: SQLiteDatabase;
  let store: WorldStore;

  beforeEach(() => {
    if (existsSync(TEST_DB_PATH)) unlinkSync(TEST_DB_PATH);
    db = new SQLiteDatabase(TEST_DB_PATH);
    store = new WorldStore(db);
  });

  afterEach(() => {
    db.close();
    if (existsSync(TEST_DB_PATH)) unlinkSync(TEST_DB_PATH);
  });

  it("saves and restores a world with characters and objects", () => {
    // Set up world
    const world = new World(32, 32);
    const char = new Character("hero-1", "Test Hero", { col: 10, row: 10 }, "blue");
    char.spriteId = "Blue/Warrior";
    world.addCharacter(char);
    world.addWorldObject(
      createResourceNode("tree-1", "Oak", { col: 5, row: 5 }, "wood", 10, "Tree"),
    );
    world.tick = 500;
    world.gameTime = 12.5;
    world.gameDay = 5;

    // Save
    store.save(world);
    expect(store.exists()).toBe(true);

    // Create fresh world and restore
    const world2 = new World(32, 32);
    const restored = store.restoreInto(world2);
    expect(restored).toBe(true);
    expect(world2.tick).toBe(500);
    expect(world2.gameTime).toBe(12.5);
    expect(world2.gameDay).toBe(5);

    const chars = world2.getAllCharacters();
    expect(chars).toHaveLength(1);
    expect(chars[0].id).toBe("hero-1");
    expect(chars[0].name).toBe("Test Hero");
    expect(chars[0].position).toEqual({ col: 10, row: 10 });
  });

  it("returns false when no save exists", () => {
    const world = new World(32, 32);
    expect(store.restoreInto(world)).toBe(false);
    expect(store.exists()).toBe(false);
  });
});

describe("MemoryStore", () => {
  let db: SQLiteDatabase;
  let store: MemoryStore;

  beforeEach(() => {
    if (existsSync(TEST_DB_PATH)) unlinkSync(TEST_DB_PATH);
    db = new SQLiteDatabase(TEST_DB_PATH);
    store = new MemoryStore(db);
  });

  afterEach(() => {
    db.close();
    if (existsSync(TEST_DB_PATH)) unlinkSync(TEST_DB_PATH);
  });

  it("saves and loads memories", () => {
    const memories: ConceptNode[] = [
      {
        id: "mem-1",
        subject: "Hero",
        predicate: "built",
        object: "farm",
        description: "Hero built a farm",
        type: "observation",
        importance: 5,
        embedding: [0.1, 0.2, 0.3],
        createdAt: 100,
        lastAccessedAt: 100,
        depth: 0,
        sourceIds: [],
        scored: true,
      },
      {
        id: "mem-2",
        subject: "Hero",
        predicate: "reflected",
        object: "progress",
        description: "I'm making good progress on my settlement",
        type: "reflection",
        importance: 7,
        embedding: null,
        createdAt: 200,
        lastAccessedAt: 200,
        depth: 1,
        sourceIds: ["mem-1"],
        scored: true,
      },
    ];

    store.saveMemories("agent-1", memories);
    const loaded = store.loadMemories("agent-1");
    expect(loaded).toHaveLength(2);
    expect(loaded[0].description).toBe("Hero built a farm");
    expect(loaded[1].type).toBe("reflection");
    expect(loaded[1].sourceIds).toEqual(["mem-1"]);
  });

  it("saves and loads agent state", () => {
    const state: AgentState = {
      characterId: "npc-1",
      profile: {
        id: "profile-1",
        name: "Test NPC",
        backstory: "A test character",
        traits: ["brave", "smart"],
        archetype: "warrior",
        autonomy: "guided",
        goals: ["Protect the village"],
        lifestyle: "Patrols during the day",
      },
      cognitive: {
        dailyPlan: [],
        hourlyPlan: [],
        currentPlanIndex: 0,
        currentAction: "idle",
        currentAddress: [],
        currentEmoji: "",
        importanceAccumulator: 0,
        lastReflectionTick: 0,
        lastPlanTick: 0,
        conversationCooldowns: {},
        inConversation: false,
      },
    };

    store.saveAgentState(state);
    const loaded = store.loadAgentState("npc-1");
    expect(loaded).not.toBeNull();
    expect(loaded!.profile.name).toBe("Test NPC");
    expect(loaded!.profile.archetype).toBe("warrior");
    expect(loaded!.cognitive.currentAction).toBe("idle");
  });
});
