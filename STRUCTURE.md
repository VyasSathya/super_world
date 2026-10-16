# Super World - Project Structure

```
super_world/
├── RESEARCH.md                    # Competitor research
├── STACK.md                       # Stack decisions
├── STRUCTURE.md                   # This file
├── GAME_LOOP_RESEARCH.md          # Three-loop architecture design
│
├── references/                    # Cloned repos for mining
│   ├── openclaw/
│   ├── smallville/
│   └── generative_agents/
│
│
│ ═══════════════════════════════════════════════════════
│  SERVER SIDE (TypeScript Monorepo)
│ ═══════════════════════════════════════════════════════
│
├── package.json                   # Root workspace config
├── pnpm-workspace.yaml
├── turbo.json
├── tsconfig.base.json             # Shared TS config
│
├── packages/
│   │
│   ├── shared/                    # @super-world/shared
│   │   ├── src/
│   │   │   ├── types/
│   │   │   │   ├── agent.ts       # Agent, Memory, Plan, Reflection types
│   │   │   │   ├── world.ts       # Tile, Location, WorldState types
│   │   │   │   ├── game.ts        # Combat, Item, Skill types
│   │   │   │   ├── base.ts        # Plot, Building, Construction, Defense types
│   │   │   │   ├── economy.ts     # Resource, Recipe, Trade, Market types
│   │   │   │   ├── protocol.ts    # Client-server message schemas
│   │   │   │   └── player.ts      # Player, Character, Session types
│   │   │   ├── constants.ts       # Game constants (tick rate, vision radius, etc.)
│   │   │   └── index.ts
│   │   └── package.json
│   │
│   ├── agent-brain/               # @super-world/agent-brain
│   │   ├── src/
│   │   │   ├── memory/
│   │   │   │   ├── memory-stream.ts      # Core memory container (from Generative Agents)
│   │   │   │   ├── concept-node.ts       # SPO triple + embedding + importance
│   │   │   │   ├── retrieval.ts          # 3-factor scoring (recency, relevance, importance)
│   │   │   │   └── types.ts              # Observation, Plan, Reflection, Characteristic
│   │   │   ├── cognition/
│   │   │   │   ├── perceive.ts           # Observe nearby events (attention bottleneck)
│   │   │   │   ├── retrieve.ts           # Score and fetch relevant memories
│   │   │   │   ├── plan.ts               # Hierarchical planning (day > hour > task)
│   │   │   │   ├── reflect.ts            # Importance-triggered insight synthesis
│   │   │   │   ├── execute.ts            # Action selection + pathfinding
│   │   │   │   └── converse.ts           # Multi-turn dialog generation
│   │   │   ├── pipeline/
│   │   │   │   ├── agent-update.ts       # Chain of Responsibility (from Smallville)
│   │   │   │   ├── update-memory.ts      # Score unweighted memories
│   │   │   │   ├── update-plans.ts       # Re-plan if observation warrants
│   │   │   │   ├── update-activity.ts    # Determine current action
│   │   │   │   ├── update-conversation.ts # Handle social interactions
│   │   │   │   └── update-reflection.ts  # Trigger reflection if threshold met
│   │   │   ├── embeddings/
│   │   │   │   ├── local-embeddings.ts   # ONNX/Transformers.js (from Smallville's BERT idea)
│   │   │   │   └── cosine-similarity.ts  # Vector math
│   │   │   └── index.ts
│   │   └── package.json
│   │
│   ├── llm/                       # @super-world/llm
│   │   ├── src/
│   │   │   ├── providers/
│   │   │   │   ├── claude.ts             # Anthropic Claude adapter
│   │   │   │   ├── openai.ts             # OpenAI fallback
│   │   │   │   └── provider.ts           # Provider interface
│   │   │   ├── prompts/
│   │   │   │   ├── templates/            # YAML prompt templates (from Smallville)
│   │   │   │   │   ├── planning.yaml
│   │   │   │   │   ├── perception.yaml
│   │   │   │   │   ├── conversation.yaml
│   │   │   │   │   ├── reflection.yaml
│   │   │   │   │   └── reaction.yaml
│   │   │   │   ├── builder.ts            # Prompt construction
│   │   │   │   └── parser.ts             # Response parsing
│   │   │   ├── cache.ts                  # LLM response caching
│   │   │   ├── cost-tracker.ts           # Token usage monitoring
│   │   │   └── index.ts
│   │   └── package.json
│   │
│   └── world-engine/              # @super-world/world-engine
│       ├── src/
│       │   ├── map/
│       │   │   ├── maze.ts               # Tile grid (from Generative Agents maze.py)
│       │   │   ├── tile.ts               # Single tile: collision, events, address
│       │   │   ├── pathfinder.ts         # A* pathfinding
│       │   │   ├── tiled-loader.ts       # Load Tiled .tmx/.json maps
│       │   │   └── spatial-index.ts      # address > tiles reverse lookup
│       │   ├── entities/
│       │   │   ├── character.ts          # Game character (agent + game stats)
│       │   │   ├── npc.ts                # Non-player characters
│       │   │   ├── item.ts               # Items, pickups
│       │   │   └── object.ts             # World objects (furniture, trees, etc.)
│       │   ├── base/
│       │   │   ├── plot.ts               # Plot grid, ownership, boundaries
│       │   │   ├── building.ts           # Building types, levels, costs, timers
│       │   │   ├── construction.ts       # Build/upgrade state machine
│       │   │   ├── defense.ts            # Defense scoring, raid resolution
│       │   │   ├── production.ts         # Passive resource generation per tick
│       │   │   └── adjacency.ts          # Adjacency bonus calculations
│       │   ├── economy/
│       │   │   ├── resources.ts          # Resource types, storage limits
│       │   │   ├── crafting.ts           # Recipes, crafting system
│       │   │   ├── trading.ts            # Agent-to-agent trade resolution
│       │   │   └── market.ts             # NPC market prices, supply/demand
│       │   ├── systems/
│       │   │   ├── movement.ts           # Character movement per tick
│       │   │   ├── combat.ts             # Battle system
│       │   │   ├── inventory.ts          # Item management
│       │   │   ├── spawning.ts           # NPC/item spawning
│       │   │   ├── world-events.ts       # Dynamic events (weather, caravans, etc.)
│       │   │   └── skills.ts             # Character skill progression
│       │   ├── world.ts                  # World state container
│       │   └── index.ts
│       └── package.json
│
├── apps/
│   │
│   ├── server/                    # @super-world/server (the game server)
│   │   ├── src/
│   │   │   ├── game-loop.ts              # Core simulation loop (20 TPS fixed timestep)
│   │   │   ├── server.ts                 # WebSocket server setup
│   │   │   ├── networking/
│   │   │   │   ├── protocol.ts           # Message types + serialization
│   │   │   │   ├── session.ts            # Player session management
│   │   │   │   ├── router.ts             # Channel > character routing (from OpenClaw)
│   │   │   │   └── sync.ts              # World state delta broadcasting
│   │   │   ├── channels/
│   │   │   │   ├── channel-adapter.ts    # Base adapter interface (from OpenClaw)
│   │   │   │   ├── telegram.ts           # Telegram bot adapter
│   │   │   │   ├── discord.ts            # Discord bot adapter
│   │   │   │   └── websocket.ts          # Direct WS (Godot client connects here)
│   │   │   ├── player/
│   │   │   │   ├── player.ts             # Player entity (owns characters)
│   │   │   │   ├── command-parser.ts     # Parse text instructions to agent directives
│   │   │   │   └── auth.ts              # Player authentication
│   │   │   ├── persistence/
│   │   │   │   ├── database.ts           # SQLite setup
│   │   │   │   ├── world-store.ts        # Save/load world state
│   │   │   │   ├── memory-store.ts       # Save/load agent memories
│   │   │   │   └── session-store.ts      # Save/load player sessions
│   │   │   └── index.ts
│   │   └── package.json
│   │
│   └── assets/                    # Shared game assets
│       ├── maps/                         # Tiled .tmx/.json source files
│       │   └── town.tmx
│       └── prompts/                      # Prompt templates (YAML)
│           ├── planning.yaml
│           ├── perception.yaml
│           ├── conversation.yaml
│           ├── reflection.yaml
│           └── reaction.yaml
│
├── tools/                         # Development utilities
│   ├── prompt-tester/             # Test prompts against LLM
│   └── sim-replay/                # Replay simulation logs
│
│
│ ═══════════════════════════════════════════════════════
│  CLIENT SIDE (Godot 4 Project)
│ ═══════════════════════════════════════════════════════
│
└── client/                        # Godot 4 project (exports to Web, iOS, Android, Desktop)
    ├── project.godot              # Godot project config
    ├── export_presets.cfg         # Export configs (Web/iOS/Android/Desktop)
    │
    ├── scenes/
    │   ├── main.tscn              # Entry scene (boot + connect)
    │   ├── world/
    │   │   ├── world.tscn         # Main game world scene
    │   │   ├── world.gd           # World scene controller
    │   │   ├── tile_map.tscn      # TileMap with imported tilesets
    │   │   └── camera.gd          # Smooth follow camera + zoom
    │   ├── ui/
    │   │   ├── hud.tscn           # In-game HUD overlay
    │   │   ├── hud.gd
    │   │   ├── chat_panel.tscn    # Text input for player commands
    │   │   ├── chat_panel.gd
    │   │   ├── character_status.tscn  # HP, inventory, current action
    │   │   ├── world_log.tscn     # Activity feed / event log
    │   │   ├── minimap.tscn       # Overview minimap
    │   │   └── menus/
    │   │       ├── main_menu.tscn
    │   │       ├── settings.tscn
    │   │       └── inventory.tscn
    │   ├── characters/
    │   │   ├── character.tscn     # Base character scene (sprite + animations)
    │   │   ├── character.gd       # Character controller (movement, animation)
    │   │   ├── speech_bubble.tscn # Chat/action bubble above character
    │   │   └── npc.tscn           # NPC variant
    │   └── base/
    │       ├── plot_view.tscn     # Render a character's plot/base
    │       ├── plot_view.gd       # Building placement visuals
    │       ├── building_sprite.tscn # Individual building rendering
    │       ├── construction_fx.tscn # Hammering animation, dust particles
    │       └── raid_fx.tscn       # Attack effects, damage numbers
    │
    ├── scripts/
    │   ├── autoload/
    │   │   ├── game_manager.gd    # Global game state, scene management
    │   │   ├── network_client.gd  # WebSocket connection + reconnect + message routing
    │   │   ├── state_sync.gd      # Apply server state deltas to local world
    │   │   └── audio_manager.gd   # Music + SFX management
    │   ├── network/
    │   │   ├── protocol.gd        # Message types (mirrors server protocol.ts)
    │   │   ├── message_handler.gd # Route incoming server messages to handlers
    │   │   └── interpolation.gd   # Smooth position interpolation between server ticks
    │   └── utils/
    │       ├── constants.gd       # Client-side constants (must match server)
    │       └── helpers.gd         # Shared utility functions
    │
    ├── assets/
    │   ├── tilesets/              # Tileset images (.png) + Godot TileSet resources
    │   ├── sprites/
    │   │   ├── characters/        # Character spritesheets + animation frames
    │   │   └── npcs/              # NPC spritesheets
    │   ├── audio/
    │   │   ├── music/             # Background music tracks
    │   │   └── sfx/               # Sound effects
    │   ├── fonts/                 # Custom fonts for UI
    │   ├── ui/                    # UI textures, icons, theme resources
    │   └── shaders/               # Custom shaders (day/night, water, etc.)
    │
    ├── addons/                    # Godot plugins (if any)
    │
    └── platform/                  # Platform-specific configs
        ├── web/                   # Web export overrides
        ├── ios/                   # iOS export settings, icons, splash
        └── android/               # Android export settings, icons, splash
```

## Dependency Graph

```
SERVER SIDE:

@super-world/shared          (no deps - types only)
       |
       +----------------------------+---------------------------+
       |                            |                           |
@super-world/llm            @super-world/world-engine   @super-world/agent-brain
  (shared)                    (shared)                    (shared, llm, world-engine)
       |                            |                           |
       +----------------------------+---------------------------+
                                    |
                            @super-world/server
                       (shared, llm, world-engine, agent-brain)


CLIENT SIDE:

Godot 4 project (standalone, connects to server via WebSocket)
  - No TypeScript dependency
  - Protocol defined in protocol.gd (mirrors server protocol.ts)
  - Assets (tilesets, sprites, audio) live in client/assets/
  - Map data loaded from server or bundled TileSet resources
```

## Key Design Decisions

### 1. Agent Brain is a Package, Not a Service
The agent brain runs in-process on the game server, not as a separate microservice. This avoids network latency for cognition and keeps the tick loop tight. If we need to scale, we shard by world region.

### 2. Channels are Adapters, Not the Core
Telegram/Discord are input adapters that normalize text to game commands. The game server doesn't know or care where input comes from. Adding a new channel = one new adapter file.

### 3. Memory Storage is SQLite, Not a Vector DB
We don't need Pinecone or Weaviate. SQLite with custom cosine similarity (like Smallville's approach) is simpler, faster for our scale, and has zero infrastructure cost. We store embeddings as BLOBs.

### 4. Prompt Templates are Assets, Not Code
YAML templates in `apps/assets/prompts/` can be tweaked without recompiling. This is critical for rapid iteration on agent behavior.

### 5. Godot Client is a Thin Client
Zero game logic in the Godot project. It renders what the server tells it to render and sends player input to the server. The server is the single source of truth. This means:
- No game state duplication or sync bugs
- Can swap the client entirely without touching the server
- Server-authoritative = anti-cheat by default
- Protocol is engine-agnostic JSON over WebSocket

### 6. Protocol Parity: protocol.ts ↔ protocol.gd
The server defines message types in TypeScript (`packages/shared/src/types/protocol.ts`). The Godot client mirrors these definitions in GDScript (`scripts/network/protocol.gd`). Any protocol change must update both files. A code generator could automate this later.

### 7. Tick-Based Simulation, Interpolated Rendering
Server simulation runs at 20 TPS (fixed timestep, deterministic). Godot client renders at 60fps with interpolation between server ticks. This gives smooth Pokemon-feel movement while keeping the networking simple and predictable.

### 8. Assets Split: Server vs Client
- **Server assets** (`apps/assets/`): Map data (for pathfinding/collision), prompt templates
- **Client assets** (`client/assets/`): Tilesets, sprites, audio, shaders, fonts, UI textures
- Maps are authored in Tiled, exported to both server (JSON for logic) and client (Godot TileSet for rendering)
