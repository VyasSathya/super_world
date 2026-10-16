import Database from "better-sqlite3";
import type BetterSqlite3 from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

// ─── Interfaces ──────────────────────────────────────────────────────────────

/** Database interface for game persistence. */
export interface GameDatabase {
  saveWorld(data: unknown): Promise<void>;
  loadWorld(): Promise<unknown | null>;
  saveAgent(agentId: string, data: unknown): Promise<void>;
  loadAgent(agentId: string): Promise<unknown | null>;
  savePlayer(playerId: string, data: unknown): Promise<void>;
  loadPlayer(playerId: string): Promise<unknown | null>;
}

// ─── Row types for SQLite queries ────────────────────────────────────────────

interface WorldRow {
  id: string;
  tick: number;
  game_time: number;
  game_day: number;
  created_at: string;
}

interface CharacterRow {
  id: string;
  name: string;
  position_col: number;
  position_row: number;
  team_color: string;
  stats: string;
  skills: string;
  inventory: string;
  alive: number;
  owner_id: string | null;
  agent_profile_id: string | null;
  sprite_id: string | null;
  animation_state: string | null;
}

interface BuildingRow {
  id: string;
  definition_id: string;
  owner_id: string;
  plot_id: string;
  position_col: number;
  position_row: number;
  level: number;
  hit_points: number;
  construction_progress: number;
  constructed: number;
  production_start_tick: number | null;
  team_color: string;
}

interface PlotRow {
  id: string;
  owner_id: string;
  origin_col: number;
  origin_row: number;
  width: number;
  height: number;
  defense_score: number;
  storage_capacity: string;
  stored_resources: string;
}

interface AgentRow {
  id: string;
  profile: string;
  cognitive_state: string;
  character_id: string;
}

interface MemoryRow {
  id: string;
  agent_id: string;
  type: string;
  subject: string;
  predicate: string;
  object: string;
  description: string;
  importance: number;
  embedding: Buffer | null;
  created_at: number;
  last_accessed_at: number;
  scored: number;
  depth: number;
  source_ids: string;
  expires_at: number | null;
}

interface PlayerRow {
  id: string;
  name: string;
  channels: string;
  character_ids: string;
  active_character_id: string | null;
  session_ids: string;
  created_at: number;
  last_online_at: number;
}

interface WorldObjectRow {
  id: string;
  type: string;
  name: string;
  position_col: number;
  position_row: number;
  blocking: number;
  sprite_id: string;
  resource_type: string | null;
  resource_amount: number | null;
  max_resource_amount: number | null;
  depleted: number | null;
  respawn_ticks_remaining: number | null;
}

interface WorldEventRow {
  id: string;
  type: string;
  description: string;
  position_col: number | null;
  position_row: number | null;
  start_tick: number;
  duration_ticks: number;
  active: number;
}

interface GameEventRow {
  id: number;
  character_id: string;
  event_type: string;
  description: string;
  tick: number;
  data: string;
}

// ─── SQLite Database ─────────────────────────────────────────────────────────

/** SQLite-backed database using better-sqlite3 for game persistence. */
export class SQLiteDatabase implements GameDatabase {
  private db: BetterSqlite3.Database;

  // Prepared statements
  private stmts!: {
    // World
    upsertWorld: BetterSqlite3.Statement;
    getWorld: BetterSqlite3.Statement;

    // Characters
    upsertCharacter: BetterSqlite3.Statement;
    getCharacter: BetterSqlite3.Statement;
    getAllCharacters: BetterSqlite3.Statement;
    deleteCharacter: BetterSqlite3.Statement;

    // Buildings
    upsertBuilding: BetterSqlite3.Statement;
    getBuilding: BetterSqlite3.Statement;
    getAllBuildings: BetterSqlite3.Statement;

    // Plots
    upsertPlot: BetterSqlite3.Statement;
    getPlot: BetterSqlite3.Statement;
    getAllPlots: BetterSqlite3.Statement;

    // Agents
    upsertAgent: BetterSqlite3.Statement;
    getAgent: BetterSqlite3.Statement;

    // Memories
    upsertMemory: BetterSqlite3.Statement;
    getMemoriesByAgent: BetterSqlite3.Statement;

    // Players
    upsertPlayer: BetterSqlite3.Statement;
    getPlayer: BetterSqlite3.Statement;
    getAllPlayers: BetterSqlite3.Statement;

    // World objects
    upsertWorldObject: BetterSqlite3.Statement;
    getWorldObject: BetterSqlite3.Statement;
    getAllWorldObjects: BetterSqlite3.Statement;
    deleteWorldObject: BetterSqlite3.Statement;

    // Game events (per-character log)
    insertGameEvent: BetterSqlite3.Statement;
    getGameEventsSince: BetterSqlite3.Statement;

    // World events
    upsertWorldEvent: BetterSqlite3.Statement;
    getActiveWorldEvents: BetterSqlite3.Statement;
  };

  constructor(filePath: string = "data/super_world.db") {
    // Ensure directory exists
    const dir = dirname(filePath);
    mkdirSync(dir, { recursive: true });

    this.db = new Database(filePath);

    // Enable WAL mode for better concurrent read/write performance
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("synchronous = NORMAL");
    this.db.pragma("foreign_keys = ON");

    this.createSchema();
    this.prepareStatements();
  }

  // ─── Schema creation ─────────────────────────────────────────────────────

  private createSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS worlds (
        id TEXT PRIMARY KEY,
        tick INTEGER,
        game_time REAL,
        game_day INTEGER,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS characters (
        id TEXT PRIMARY KEY,
        name TEXT,
        position_col INTEGER,
        position_row INTEGER,
        team_color TEXT,
        stats TEXT,
        skills TEXT,
        inventory TEXT,
        alive INTEGER DEFAULT 1,
        owner_id TEXT,
        agent_profile_id TEXT,
        sprite_id TEXT,
        animation_state TEXT
      );

      CREATE TABLE IF NOT EXISTS buildings (
        id TEXT PRIMARY KEY,
        definition_id TEXT,
        owner_id TEXT,
        plot_id TEXT,
        position_col INTEGER,
        position_row INTEGER,
        level INTEGER,
        hit_points INTEGER,
        construction_progress REAL,
        constructed INTEGER,
        production_start_tick INTEGER,
        team_color TEXT
      );

      CREATE TABLE IF NOT EXISTS plots (
        id TEXT PRIMARY KEY,
        owner_id TEXT,
        origin_col INTEGER,
        origin_row INTEGER,
        width INTEGER,
        height INTEGER,
        defense_score REAL,
        storage_capacity TEXT,
        stored_resources TEXT
      );

      CREATE TABLE IF NOT EXISTS agents (
        id TEXT PRIMARY KEY,
        profile TEXT,
        cognitive_state TEXT,
        character_id TEXT
      );

      CREATE TABLE IF NOT EXISTS memories (
        id TEXT PRIMARY KEY,
        agent_id TEXT,
        type TEXT,
        subject TEXT,
        predicate TEXT,
        object TEXT,
        description TEXT,
        importance REAL,
        embedding BLOB,
        created_at INTEGER,
        last_accessed_at INTEGER,
        scored INTEGER DEFAULT 0,
        depth INTEGER DEFAULT 0,
        source_ids TEXT,
        expires_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS players (
        id TEXT PRIMARY KEY,
        name TEXT,
        channels TEXT,
        character_ids TEXT,
        active_character_id TEXT,
        session_ids TEXT,
        created_at INTEGER,
        last_online_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS world_objects (
        id TEXT PRIMARY KEY,
        type TEXT,
        name TEXT,
        position_col INTEGER,
        position_row INTEGER,
        blocking INTEGER,
        sprite_id TEXT,
        resource_type TEXT,
        resource_amount INTEGER,
        max_resource_amount INTEGER,
        depleted INTEGER,
        respawn_ticks_remaining INTEGER
      );

      CREATE TABLE IF NOT EXISTS world_events (
        id TEXT PRIMARY KEY,
        type TEXT,
        description TEXT,
        position_col INTEGER,
        position_row INTEGER,
        start_tick INTEGER,
        duration_ticks INTEGER,
        active INTEGER
      );

      CREATE TABLE IF NOT EXISTS game_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        character_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        description TEXT NOT NULL,
        tick INTEGER NOT NULL,
        data TEXT DEFAULT '{}'
      );

      CREATE INDEX IF NOT EXISTS idx_memories_agent_id ON memories(agent_id);
      CREATE INDEX IF NOT EXISTS idx_characters_owner_id ON characters(owner_id);
      CREATE INDEX IF NOT EXISTS idx_buildings_plot_id ON buildings(plot_id);
      CREATE INDEX IF NOT EXISTS idx_buildings_owner_id ON buildings(owner_id);
      CREATE INDEX IF NOT EXISTS idx_world_events_active ON world_events(active);
      CREATE INDEX IF NOT EXISTS idx_game_events_character ON game_events(character_id, tick);
    `);
  }

  // ─── Prepared statements ──────────────────────────────────────────────────

  private prepareStatements(): void {
    this.stmts = {
      // World
      upsertWorld: this.db.prepare(`
        INSERT INTO worlds (id, tick, game_time, game_day)
        VALUES (@id, @tick, @game_time, @game_day)
        ON CONFLICT(id) DO UPDATE SET
          tick = @tick,
          game_time = @game_time,
          game_day = @game_day
      `),
      getWorld: this.db.prepare(`SELECT * FROM worlds WHERE id = ?`),

      // Characters
      upsertCharacter: this.db.prepare(`
        INSERT INTO characters (id, name, position_col, position_row, team_color, stats, skills, inventory, alive, owner_id, agent_profile_id, sprite_id, animation_state)
        VALUES (@id, @name, @position_col, @position_row, @team_color, @stats, @skills, @inventory, @alive, @owner_id, @agent_profile_id, @sprite_id, @animation_state)
        ON CONFLICT(id) DO UPDATE SET
          name = @name,
          position_col = @position_col,
          position_row = @position_row,
          team_color = @team_color,
          stats = @stats,
          skills = @skills,
          inventory = @inventory,
          alive = @alive,
          owner_id = @owner_id,
          agent_profile_id = @agent_profile_id,
          sprite_id = @sprite_id,
          animation_state = @animation_state
      `),
      getCharacter: this.db.prepare(`SELECT * FROM characters WHERE id = ?`),
      getAllCharacters: this.db.prepare(`SELECT * FROM characters`),
      deleteCharacter: this.db.prepare(`DELETE FROM characters WHERE id = ?`),

      // Buildings
      upsertBuilding: this.db.prepare(`
        INSERT INTO buildings (id, definition_id, owner_id, plot_id, position_col, position_row, level, hit_points, construction_progress, constructed, production_start_tick, team_color)
        VALUES (@id, @definition_id, @owner_id, @plot_id, @position_col, @position_row, @level, @hit_points, @construction_progress, @constructed, @production_start_tick, @team_color)
        ON CONFLICT(id) DO UPDATE SET
          definition_id = @definition_id,
          owner_id = @owner_id,
          plot_id = @plot_id,
          position_col = @position_col,
          position_row = @position_row,
          level = @level,
          hit_points = @hit_points,
          construction_progress = @construction_progress,
          constructed = @constructed,
          production_start_tick = @production_start_tick,
          team_color = @team_color
      `),
      getBuilding: this.db.prepare(`SELECT * FROM buildings WHERE id = ?`),
      getAllBuildings: this.db.prepare(`SELECT * FROM buildings`),

      // Plots
      upsertPlot: this.db.prepare(`
        INSERT INTO plots (id, owner_id, origin_col, origin_row, width, height, defense_score, storage_capacity, stored_resources)
        VALUES (@id, @owner_id, @origin_col, @origin_row, @width, @height, @defense_score, @storage_capacity, @stored_resources)
        ON CONFLICT(id) DO UPDATE SET
          owner_id = @owner_id,
          origin_col = @origin_col,
          origin_row = @origin_row,
          width = @width,
          height = @height,
          defense_score = @defense_score,
          storage_capacity = @storage_capacity,
          stored_resources = @stored_resources
      `),
      getPlot: this.db.prepare(`SELECT * FROM plots WHERE id = ?`),
      getAllPlots: this.db.prepare(`SELECT * FROM plots`),

      // Agents
      upsertAgent: this.db.prepare(`
        INSERT INTO agents (id, profile, cognitive_state, character_id)
        VALUES (@id, @profile, @cognitive_state, @character_id)
        ON CONFLICT(id) DO UPDATE SET
          profile = @profile,
          cognitive_state = @cognitive_state,
          character_id = @character_id
      `),
      getAgent: this.db.prepare(`SELECT * FROM agents WHERE id = ?`),

      // Memories
      upsertMemory: this.db.prepare(`
        INSERT INTO memories (id, agent_id, type, subject, predicate, object, description, importance, embedding, created_at, last_accessed_at, scored, depth, source_ids, expires_at)
        VALUES (@id, @agent_id, @type, @subject, @predicate, @object, @description, @importance, @embedding, @created_at, @last_accessed_at, @scored, @depth, @source_ids, @expires_at)
        ON CONFLICT(id) DO UPDATE SET
          agent_id = @agent_id,
          type = @type,
          subject = @subject,
          predicate = @predicate,
          object = @object,
          description = @description,
          importance = @importance,
          embedding = @embedding,
          created_at = @created_at,
          last_accessed_at = @last_accessed_at,
          scored = @scored,
          depth = @depth,
          source_ids = @source_ids,
          expires_at = @expires_at
      `),
      getMemoriesByAgent: this.db.prepare(`SELECT * FROM memories WHERE agent_id = ?`),

      // Players
      upsertPlayer: this.db.prepare(`
        INSERT INTO players (id, name, channels, character_ids, active_character_id, session_ids, created_at, last_online_at)
        VALUES (@id, @name, @channels, @character_ids, @active_character_id, @session_ids, @created_at, @last_online_at)
        ON CONFLICT(id) DO UPDATE SET
          name = @name,
          channels = @channels,
          character_ids = @character_ids,
          active_character_id = @active_character_id,
          session_ids = @session_ids,
          created_at = @created_at,
          last_online_at = @last_online_at
      `),
      getPlayer: this.db.prepare(`SELECT * FROM players WHERE id = ?`),
      getAllPlayers: this.db.prepare(`SELECT * FROM players`),

      // World objects
      upsertWorldObject: this.db.prepare(`
        INSERT INTO world_objects (id, type, name, position_col, position_row, blocking, sprite_id, resource_type, resource_amount, max_resource_amount, depleted, respawn_ticks_remaining)
        VALUES (@id, @type, @name, @position_col, @position_row, @blocking, @sprite_id, @resource_type, @resource_amount, @max_resource_amount, @depleted, @respawn_ticks_remaining)
        ON CONFLICT(id) DO UPDATE SET
          type = @type,
          name = @name,
          position_col = @position_col,
          position_row = @position_row,
          blocking = @blocking,
          sprite_id = @sprite_id,
          resource_type = @resource_type,
          resource_amount = @resource_amount,
          max_resource_amount = @max_resource_amount,
          depleted = @depleted,
          respawn_ticks_remaining = @respawn_ticks_remaining
      `),
      getWorldObject: this.db.prepare(`SELECT * FROM world_objects WHERE id = ?`),
      getAllWorldObjects: this.db.prepare(`SELECT * FROM world_objects`),
      deleteWorldObject: this.db.prepare(`DELETE FROM world_objects WHERE id = ?`),

      // Game events (per-character log)
      insertGameEvent: this.db.prepare(`
        INSERT INTO game_events (character_id, event_type, description, tick, data)
        VALUES (@character_id, @event_type, @description, @tick, @data)
      `),
      getGameEventsSince: this.db.prepare(`
        SELECT * FROM game_events WHERE character_id = ? AND tick > ? ORDER BY tick DESC LIMIT 50
      `),

      // World events
      upsertWorldEvent: this.db.prepare(`
        INSERT INTO world_events (id, type, description, position_col, position_row, start_tick, duration_ticks, active)
        VALUES (@id, @type, @description, @position_col, @position_row, @start_tick, @duration_ticks, @active)
        ON CONFLICT(id) DO UPDATE SET
          type = @type,
          description = @description,
          position_col = @position_col,
          position_row = @position_row,
          start_tick = @start_tick,
          duration_ticks = @duration_ticks,
          active = @active
      `),
      getActiveWorldEvents: this.db.prepare(`SELECT * FROM world_events WHERE active = 1`),
    };
  }

  // ─── GameDatabase interface (async wrappers) ─────────────────────────────

  async saveWorld(data: unknown): Promise<void> {
    const d = data as Record<string, unknown>;
    this.saveWorldState(
      (d.tick as number) ?? 0,
      (d.gameTime as number) ?? 0,
      (d.gameDay as number) ?? 1,
    );
  }

  async loadWorld(): Promise<unknown | null> {
    return this.loadWorldState();
  }

  async saveAgent(agentId: string, data: unknown): Promise<void> {
    const d = data as Record<string, unknown>;

    // If data contains memories array, save them individually
    if (d.memories && Array.isArray(d.memories)) {
      for (const memory of d.memories) {
        this.saveMemory(agentId, memory);
      }
    }

    // If data contains profile/cognitive state, save the agent record
    if (d.profile || d.cognitive) {
      this.stmts.upsertAgent.run({
        id: agentId,
        profile: d.profile ? JSON.stringify(d.profile) : "{}",
        cognitive_state: d.cognitive ? JSON.stringify(d.cognitive) : "{}",
        character_id: (d.characterId as string) ?? null,
      });
    }
  }

  async loadAgent(agentId: string): Promise<unknown | null> {
    const agentRow = this.stmts.getAgent.get(agentId) as AgentRow | undefined;
    const memories = this.getMemories(agentId);

    if (!agentRow && memories.length === 0) return null;

    return {
      profile: agentRow ? JSON.parse(agentRow.profile) : undefined,
      cognitive: agentRow ? JSON.parse(agentRow.cognitive_state) : undefined,
      characterId: agentRow?.character_id ?? undefined,
      memories,
    };
  }

  async savePlayer(playerId: string, data: unknown): Promise<void> {
    const d = data as Record<string, unknown>;
    this.savePlayerSync({
      id: playerId,
      name: (d.name as string) ?? "",
      channels: d.channels ?? [],
      characterIds: d.characterIds ?? [],
      activeCharacterId: (d.activeCharacterId as string) ?? null,
      sessionIds: d.sessionIds ?? [],
      createdAt: (d.createdAt as number) ?? Date.now(),
      lastOnlineAt: (d.lastOnlineAt as number) ?? Date.now(),
    });
  }

  async loadPlayer(playerId: string): Promise<unknown | null> {
    return this.getPlayer(playerId);
  }

  // ─── Agent state (sync) ──────────────────────────────────────────────────

  saveAgentState(state: {
    characterId: string;
    profile: unknown;
    cognitive: unknown;
  }): void {
    this.stmts.upsertAgent.run({
      id: state.characterId,
      profile: JSON.stringify(state.profile),
      cognitive_state: JSON.stringify(state.cognitive),
      character_id: state.characterId,
    });
  }

  loadAgentState(characterId: string): {
    characterId: string;
    profile: unknown;
    cognitive: unknown;
  } | null {
    const row = this.stmts.getAgent.get(characterId) as AgentRow | undefined;
    if (!row) return null;
    return {
      characterId: row.character_id,
      profile: JSON.parse(row.profile),
      cognitive: JSON.parse(row.cognitive_state),
    };
  }

  getAllAgentStates(): Array<{
    characterId: string;
    profile: unknown;
    cognitive: unknown;
  }> {
    const rows = this.db.prepare("SELECT * FROM agents").all() as AgentRow[];
    return rows.map((row) => ({
      characterId: row.character_id,
      profile: JSON.parse(row.profile),
      cognitive: JSON.parse(row.cognitive_state),
    }));
  }

  // ─── World state ──────────────────────────────────────────────────────────

  saveWorldState(tick: number, gameTime: number, gameDay: number): void {
    this.stmts.upsertWorld.run({
      id: "main",
      tick,
      game_time: gameTime,
      game_day: gameDay,
    });
  }

  loadWorldState(): { tick: number; gameTime: number; gameDay: number } | null {
    const row = this.stmts.getWorld.get("main") as WorldRow | undefined;
    if (!row) return null;
    return {
      tick: row.tick,
      gameTime: row.game_time,
      gameDay: row.game_day,
    };
  }

  // ─── Characters ───────────────────────────────────────────────────────────

  saveCharacter(character: {
    id: string;
    name: string;
    position: { col: number; row: number };
    teamColor: string;
    stats: unknown;
    skills: unknown;
    inventory: unknown;
    alive: boolean;
    ownerId?: string | null;
    agentProfileId?: string | null;
    spriteId?: string;
    animationState?: string;
  }): void {
    // Serialize skills: if it's a Map, convert to plain object
    let skillsData: unknown = character.skills;
    if (character.skills instanceof Map) {
      const obj: Record<string, unknown> = {};
      for (const [key, value] of character.skills as Map<string, unknown>) {
        obj[key] = value;
      }
      skillsData = obj;
    }

    this.stmts.upsertCharacter.run({
      id: character.id,
      name: character.name,
      position_col: character.position.col,
      position_row: character.position.row,
      team_color: character.teamColor,
      stats: JSON.stringify(character.stats),
      skills: JSON.stringify(skillsData),
      inventory: JSON.stringify(character.inventory),
      alive: character.alive ? 1 : 0,
      owner_id: character.ownerId ?? null,
      agent_profile_id: character.agentProfileId ?? null,
      sprite_id: character.spriteId ?? null,
      animation_state: character.animationState ?? null,
    });
  }

  getCharacters(): CharacterRow[] {
    return this.stmts.getAllCharacters.all() as CharacterRow[];
  }

  /** Get all characters deserialized into a plain-object form. */
  getCharactersDeserialized(): Array<{
    id: string;
    name: string;
    position: { col: number; row: number };
    teamColor: string;
    stats: unknown;
    skills: Record<string, unknown>;
    inventory: unknown;
    alive: boolean;
    ownerId: string | null;
    agentProfileId: string | null;
    spriteId: string | null;
    animationState: string | null;
  }> {
    const rows = this.getCharacters();
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      position: { col: row.position_col, row: row.position_row },
      teamColor: row.team_color,
      stats: JSON.parse(row.stats),
      skills: JSON.parse(row.skills),
      inventory: JSON.parse(row.inventory),
      alive: row.alive === 1,
      ownerId: row.owner_id,
      agentProfileId: row.agent_profile_id,
      spriteId: row.sprite_id,
      animationState: row.animation_state,
    }));
  }

  deleteCharacter(id: string): void {
    this.stmts.deleteCharacter.run(id);
  }

  // ─── Buildings ────────────────────────────────────────────────────────────

  saveBuilding(building: {
    id: string;
    definitionId: string;
    ownerId: string;
    plotId: string;
    position: { col: number; row: number };
    level: number;
    hitPoints: number;
    constructionProgress: number;
    constructed: boolean;
    productionStartTick?: number | null;
    teamColor: string;
  }): void {
    this.stmts.upsertBuilding.run({
      id: building.id,
      definition_id: building.definitionId,
      owner_id: building.ownerId,
      plot_id: building.plotId,
      position_col: building.position.col,
      position_row: building.position.row,
      level: building.level,
      hit_points: building.hitPoints,
      construction_progress: building.constructionProgress,
      constructed: building.constructed ? 1 : 0,
      production_start_tick: building.productionStartTick ?? null,
      team_color: building.teamColor,
    });
  }

  getBuildings(): Array<{
    id: string;
    definitionId: string;
    ownerId: string;
    plotId: string;
    position: { col: number; row: number };
    level: number;
    hitPoints: number;
    constructionProgress: number;
    constructed: boolean;
    productionStartTick: number | undefined;
    teamColor: string;
  }> {
    const rows = this.stmts.getAllBuildings.all() as BuildingRow[];
    return rows.map((row) => ({
      id: row.id,
      definitionId: row.definition_id,
      ownerId: row.owner_id,
      plotId: row.plot_id,
      position: { col: row.position_col, row: row.position_row },
      level: row.level,
      hitPoints: row.hit_points,
      constructionProgress: row.construction_progress,
      constructed: row.constructed === 1,
      productionStartTick: row.production_start_tick ?? undefined,
      teamColor: row.team_color,
    }));
  }

  // ─── Plots ────────────────────────────────────────────────────────────────

  savePlot(plot: {
    id: string;
    ownerId: string;
    origin: { col: number; row: number };
    width: number;
    height: number;
    defenseScore: number;
    storageCapacity: unknown;
    storedResources: unknown;
  }): void {
    this.stmts.upsertPlot.run({
      id: plot.id,
      owner_id: plot.ownerId,
      origin_col: plot.origin.col,
      origin_row: plot.origin.row,
      width: plot.width,
      height: plot.height,
      defense_score: plot.defenseScore,
      storage_capacity: JSON.stringify(plot.storageCapacity),
      stored_resources: JSON.stringify(plot.storedResources),
    });
  }

  getPlots(): Array<{
    id: string;
    ownerId: string;
    origin: { col: number; row: number };
    width: number;
    height: number;
    defenseScore: number;
    storageCapacity: unknown;
    storedResources: unknown;
  }> {
    const rows = this.stmts.getAllPlots.all() as PlotRow[];
    return rows.map((row) => ({
      id: row.id,
      ownerId: row.owner_id,
      origin: { col: row.origin_col, row: row.origin_row },
      width: row.width,
      height: row.height,
      defenseScore: row.defense_score,
      storageCapacity: JSON.parse(row.storage_capacity),
      storedResources: JSON.parse(row.stored_resources),
    }));
  }

  // ─── World Objects ────────────────────────────────────────────────────────

  saveWorldObject(obj: {
    id: string;
    type: string;
    name: string;
    position: { col: number; row: number };
    blocking: boolean;
    spriteId: string;
    resourceType?: string | null;
    resourceAmount?: number | null;
    maxResourceAmount?: number | null;
    depleted?: boolean | null;
    respawnTicksRemaining?: number | null;
  }): void {
    this.stmts.upsertWorldObject.run({
      id: obj.id,
      type: obj.type,
      name: obj.name,
      position_col: obj.position.col,
      position_row: obj.position.row,
      blocking: obj.blocking ? 1 : 0,
      sprite_id: obj.spriteId,
      resource_type: obj.resourceType ?? null,
      resource_amount: obj.resourceAmount ?? null,
      max_resource_amount: obj.maxResourceAmount ?? null,
      depleted: obj.depleted != null ? (obj.depleted ? 1 : 0) : null,
      respawn_ticks_remaining: obj.respawnTicksRemaining ?? null,
    });
  }

  getWorldObjects(): Array<{
    id: string;
    type: string;
    name: string;
    position: { col: number; row: number };
    blocking: boolean;
    spriteId: string;
    resourceType?: string;
    resourceAmount?: number;
    maxResourceAmount?: number;
    depleted?: boolean;
    respawnTicksRemaining?: number;
  }> {
    const rows = this.stmts.getAllWorldObjects.all() as WorldObjectRow[];
    return rows.map((row) => {
      const obj: {
        id: string;
        type: string;
        name: string;
        position: { col: number; row: number };
        blocking: boolean;
        spriteId: string;
        resourceType?: string;
        resourceAmount?: number;
        maxResourceAmount?: number;
        depleted?: boolean;
        respawnTicksRemaining?: number;
      } = {
        id: row.id,
        type: row.type,
        name: row.name,
        position: { col: row.position_col, row: row.position_row },
        blocking: row.blocking === 1,
        spriteId: row.sprite_id,
      };
      if (row.resource_type != null) obj.resourceType = row.resource_type;
      if (row.resource_amount != null) obj.resourceAmount = row.resource_amount;
      if (row.max_resource_amount != null) obj.maxResourceAmount = row.max_resource_amount;
      if (row.depleted != null) obj.depleted = row.depleted === 1;
      if (row.respawn_ticks_remaining != null) obj.respawnTicksRemaining = row.respawn_ticks_remaining;
      return obj;
    });
  }

  deleteWorldObject(id: string): void {
    this.stmts.deleteWorldObject.run(id);
  }

  // ─── Memories ─────────────────────────────────────────────────────────────

  saveMemory(
    agentId: string,
    memory: {
      id: string;
      type: string;
      subject: string;
      predicate: string;
      object: string;
      description: string;
      importance: number;
      embedding?: number[] | null;
      createdAt: number;
      lastAccessedAt: number;
      scored?: boolean;
      depth?: number;
      sourceIds?: string[];
      expiresAt?: number | null;
    },
  ): void {
    // Serialize embedding to a Buffer of Float32Array bytes
    let embeddingBuffer: Buffer | null = null;
    if (memory.embedding && memory.embedding.length > 0) {
      const float32 = new Float32Array(memory.embedding);
      embeddingBuffer = Buffer.from(float32.buffer);
    }

    this.stmts.upsertMemory.run({
      id: memory.id,
      agent_id: agentId,
      type: memory.type,
      subject: memory.subject,
      predicate: memory.predicate,
      object: memory.object,
      description: memory.description,
      importance: memory.importance,
      embedding: embeddingBuffer,
      created_at: memory.createdAt,
      last_accessed_at: memory.lastAccessedAt,
      scored: memory.scored ? 1 : 0,
      depth: memory.depth ?? 0,
      source_ids: JSON.stringify(memory.sourceIds ?? []),
      expires_at: memory.expiresAt ?? null,
    });
  }

  getMemories(agentId: string): Array<{
    id: string;
    type: string;
    subject: string;
    predicate: string;
    object: string;
    description: string;
    importance: number;
    embedding: number[] | null;
    createdAt: number;
    lastAccessedAt: number;
    scored: boolean;
    depth: number;
    sourceIds: string[];
    expiresAt?: number;
  }> {
    const rows = this.stmts.getMemoriesByAgent.all(agentId) as MemoryRow[];
    return rows.map((row) => {
      // Deserialize embedding from Float32Array buffer
      let embedding: number[] | null = null;
      if (row.embedding && row.embedding.length > 0) {
        const float32 = new Float32Array(
          row.embedding.buffer,
          row.embedding.byteOffset,
          row.embedding.byteLength / 4,
        );
        embedding = Array.from(float32);
      }

      const result: {
        id: string;
        type: string;
        subject: string;
        predicate: string;
        object: string;
        description: string;
        importance: number;
        embedding: number[] | null;
        createdAt: number;
        lastAccessedAt: number;
        scored: boolean;
        depth: number;
        sourceIds: string[];
        expiresAt?: number;
      } = {
        id: row.id,
        type: row.type,
        subject: row.subject,
        predicate: row.predicate,
        object: row.object,
        description: row.description,
        importance: row.importance,
        embedding,
        createdAt: row.created_at,
        lastAccessedAt: row.last_accessed_at,
        scored: row.scored === 1,
        depth: row.depth,
        sourceIds: JSON.parse(row.source_ids),
      };
      if (row.expires_at != null) {
        result.expiresAt = row.expires_at;
      }
      return result;
    });
  }

  // ─── Players ──────────────────────────────────────────────────────────────

  private savePlayerSync(player: {
    id: string;
    name: string;
    channels: unknown;
    characterIds: unknown;
    activeCharacterId: string | null;
    sessionIds: unknown;
    createdAt: number;
    lastOnlineAt: number;
  }): void {
    this.stmts.upsertPlayer.run({
      id: player.id,
      name: player.name,
      channels: JSON.stringify(player.channels),
      character_ids: JSON.stringify(player.characterIds),
      active_character_id: player.activeCharacterId,
      session_ids: JSON.stringify(player.sessionIds),
      created_at: player.createdAt,
      last_online_at: player.lastOnlineAt,
    });
  }

  getPlayer(id: string): {
    id: string;
    name: string;
    channels: unknown[];
    characterIds: string[];
    activeCharacterId: string | null;
    sessionIds: string[];
    createdAt: number;
    lastOnlineAt: number;
  } | null {
    const row = this.stmts.getPlayer.get(id) as PlayerRow | undefined;
    if (!row) return null;
    return this.deserializePlayerRow(row);
  }

  getPlayerByExternalId(
    channelType: string,
    externalId: string,
  ): {
    id: string;
    name: string;
    channels: unknown[];
    characterIds: string[];
    activeCharacterId: string | null;
    sessionIds: string[];
    createdAt: number;
    lastOnlineAt: number;
  } | null {
    // Search through all players for matching channel link.
    // For large player counts, consider adding a dedicated index table.
    const rows = this.stmts.getAllPlayers.all() as PlayerRow[];
    for (const row of rows) {
      const channels = JSON.parse(row.channels) as Array<{
        channelType: string;
        externalId: string;
      }>;
      const match = channels.find(
        (ch) => ch.channelType === channelType && ch.externalId === externalId,
      );
      if (match) {
        return this.deserializePlayerRow(row);
      }
    }
    return null;
  }

  getAllPlayers(): Array<{
    id: string;
    name: string;
    channels: unknown[];
    characterIds: string[];
    activeCharacterId: string | null;
    sessionIds: string[];
    createdAt: number;
    lastOnlineAt: number;
  }> {
    const rows = this.stmts.getAllPlayers.all() as PlayerRow[];
    return rows.map((row) => this.deserializePlayerRow(row));
  }

  private deserializePlayerRow(row: PlayerRow): {
    id: string;
    name: string;
    channels: unknown[];
    characterIds: string[];
    activeCharacterId: string | null;
    sessionIds: string[];
    createdAt: number;
    lastOnlineAt: number;
  } {
    return {
      id: row.id,
      name: row.name,
      channels: JSON.parse(row.channels),
      characterIds: JSON.parse(row.character_ids),
      activeCharacterId: row.active_character_id,
      sessionIds: JSON.parse(row.session_ids),
      createdAt: row.created_at,
      lastOnlineAt: row.last_online_at,
    };
  }

  // ─── World Events ─────────────────────────────────────────────────────────

  saveWorldEvent(event: {
    id: string;
    type: string;
    description: string;
    position?: { col: number; row: number } | null;
    startTick: number;
    durationTicks: number;
    active: boolean;
  }): void {
    this.stmts.upsertWorldEvent.run({
      id: event.id,
      type: event.type,
      description: event.description,
      position_col: event.position?.col ?? null,
      position_row: event.position?.row ?? null,
      start_tick: event.startTick,
      duration_ticks: event.durationTicks,
      active: event.active ? 1 : 0,
    });
  }

  getActiveWorldEvents(): Array<{
    id: string;
    type: string;
    description: string;
    position: { col: number; row: number } | null;
    startTick: number;
    durationTicks: number;
    active: boolean;
  }> {
    const rows = this.stmts.getActiveWorldEvents.all() as WorldEventRow[];
    return rows.map((row) => ({
      id: row.id,
      type: row.type,
      description: row.description,
      position:
        row.position_col != null && row.position_row != null
          ? { col: row.position_col, row: row.position_row }
          : null,
      startTick: row.start_tick,
      durationTicks: row.duration_ticks,
      active: row.active === 1,
    }));
  }

  // ─── Game Events (per-character log) ──────────────────────────────────────

  logGameEvent(characterId: string, eventType: string, description: string, tick: number, data?: Record<string, unknown>): void {
    this.stmts.insertGameEvent.run({
      character_id: characterId,
      event_type: eventType,
      description,
      tick,
      data: JSON.stringify(data ?? {}),
    });
  }

  getGameEventsSince(characterId: string, sinceTick: number): Array<{
    eventType: string;
    description: string;
    tick: number;
    data: Record<string, unknown>;
  }> {
    const rows = this.stmts.getGameEventsSince.all(characterId, sinceTick) as GameEventRow[];
    return rows.map((row) => ({
      eventType: row.event_type,
      description: row.description,
      tick: row.tick,
      data: JSON.parse(row.data),
    }));
  }

  // ─── Lifecycle ────────────────────────────────────────────────────────────

  /** Close the database connection. */
  close(): void {
    this.db.close();
  }
}

// ─── In-Memory Database ──────────────────────────────────────────────────────

/** In-memory database for local development and tests. */
export class InMemoryDatabase implements GameDatabase {
  private store: Map<string, unknown> = new Map();

  async saveWorld(data: unknown): Promise<void> {
    this.store.set("world", data);
  }

  async loadWorld(): Promise<unknown | null> {
    return this.store.get("world") ?? null;
  }

  async saveAgent(agentId: string, data: unknown): Promise<void> {
    this.store.set(`agent:${agentId}`, data);
  }

  async loadAgent(agentId: string): Promise<unknown | null> {
    return this.store.get(`agent:${agentId}`) ?? null;
  }

  async savePlayer(playerId: string, data: unknown): Promise<void> {
    this.store.set(`player:${playerId}`, data);
  }

  async loadPlayer(playerId: string): Promise<unknown | null> {
    return this.store.get(`player:${playerId}`) ?? null;
  }
}
