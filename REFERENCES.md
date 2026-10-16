# Super World - Reference Projects to Clone & Explore

## What We're Building
A multiplayer game with Pokemon-like aesthetics where players control characters by giving them text instructions (via text, Telegram, etc.). Characters act autonomously as much as possible.

## What We Already Have (in `references/`)
- `generative_agents` — Stanford's original 25-agent simulation (Python/Django). Agent cognition architecture: memory stream, perceive-retrieve-plan-reflect-act pipeline.
- `smallville` — Java reimplementation of Generative Agents. Chain of Responsibility update pipeline, local BERT embeddings, event bus.
- `openclaw` — Multi-channel AI agent platform (TypeScript). Channel adapters, WebSocket RPC, session persistence, routing.

---

## Tier 1 — Clone These First

### AI Town (a16z / Convex)
- **Repo**: https://github.com/a16z-infra/ai-town
- **Stack**: TypeScript, Convex backend, React frontend, PixiJS rendering
- **Stars**: ~9.1k
- **License**: MIT

**What to mine**:
- Full game-engine loop on the server side. Convex handles shared global state, transactions, and simulation.
- Agents and humans submit inputs through the same interface — exactly what we need for text-controlled characters.
- Memory system implements Stanford's architecture — observation memories + reflection memories + vector search for retrieval.
- Agents converse with each other and with human players using configurable LLMs.
- The v2 update (documented at stack.convex.dev/ai-town-v2) refined the architecture further.

**Relevance**: Closest existing open-source project to our vision. Solves the shared-state + agent-loop problem in TypeScript. Study how they handle the multiplayer + AI agent integration.

---

### Kaetram-Open
- **Repo**: https://github.com/Kaetram/Kaetram-Open
- **Stack**: TypeScript (full stack — client + server), Yarn workspaces monorepo
- **Stars**: ~666
- **License**: MIT

**What to mine**:
- Full 2D tile-based MMORPG with real-time multiplayer.
- Region-based map segmentation with static and dynamic tiles. Uses Tiled map editor.
- uWebSockets for real-time player sync. Server clustering, friend lists, guilds, cross-server communication.
- Full game systems: combat, quests, NPCs, items, equipment, trading, leaderboards, dynamic lighting.
- Monorepo structure (client + server) is the closest architectural match to our planned structure.

**Relevance**: The single best reference for TypeScript tile-based multiplayer architecture. Study its networking, map system, and client/server split.

---

### Pokemon Showdown
- **Repo**: https://github.com/smogon/pokemon-showdown
- **Stack**: TypeScript, Node.js
- **Stars**: ~5.5k
- **License**: MIT

**What to mine**:
- The `sim/` directory is a standalone, importable, deterministic battle simulator. Clean turn-based state machine with move validation, damage calculation, ability triggers, weather, terrain.
- Room-based multiplayer using WebSockets. Chat rooms, battle rooms, matchmaking, ladder/rankings.
- Comprehensive Pokedex data, move data, ability data, item data — all in structured TypeScript.
- Supports Gen 1-9, singles/doubles/triples.

**Relevance**: Essential reference for battle engine design. The `sim/` module could be adapted or used as inspiration for our own combat system.

---

### Colyseus
- **Repo**: https://github.com/colyseus/colyseus
- **Stack**: TypeScript, Node.js
- **Stars**: ~3k+
- **License**: MIT

**What to mine**:
- Authoritative multiplayer game server. Room-based architecture with automatic state synchronization (delta-compressed, binary-encoded).
- Schema-based state definition. Matchmaking. WebSocket transport.
- SDKs for Web, Unity, Defold, Haxe, Cocos, Construct3.
- See also: `colyseus/tutorial-phaser` — official step-by-step tutorial for Phaser + Colyseus integration.

**Relevance**: Study the patterns even if we roll our own server. The state sync, room lifecycle, and delta compression approaches are directly applicable.

---

### Godot Tiny MMO
- **Repo**: https://github.com/SlayHorizon/godot-tiny-mmo
- **Stack**: GDScript (96.7%), Godot 4.6+
- **Stars**: ~165
- **License**: MIT

**What to mine**:
- Full MMO architecture with Gateway server, Master server, and World server separation.
- WebSocket networking via `WebSocketMultiplayerPeer` — exactly the transport we need for the Godot client.
- Custom byte-packed protocol (`PackedByteArray`) instead of string-based messages for efficiency.
- ID-based entity system with `spawn_state` and `sync_state` patterns.
- Authentication, SQLite persistence, character creation (3 RPG classes).
- Web-based admin dashboard for monitoring.

**Relevance**: Closest match to our Godot client architecture. The byte-packed protocol and spawn/sync state separation are directly applicable.

---

## Tier 2 — Clone for Specific Systems

### PokeRogue
- **Repo**: https://github.com/pagefaultgames/pokerogue
- **Stack**: TypeScript, Phaser 3
- **Stars**: ~5.5k
- **License**: AGPL-3.0

**What to mine**:
- Full Pokemon battle mechanics — types, abilities, moves, status effects, items, trainer AI.
- Phase-based battle flow (turn queue system) is extremely well-architected.
- Roguelite stacking item system, biome progression, egg hatching, starter unlocks.
- Complete Pokemon sprite rendering pipeline with animated sprites, shiny variants, form changes.
- Clean separation of game data (species, moves, abilities, items) from game logic.

**Relevance**: Best TypeScript reference for Pokemon combat system and creature data modeling.

---

### Tuxemon
- **Repo**: https://github.com/Tuxemon/Tuxemon
- **Stack**: Python (pygame)
- **Stars**: ~1,075
- **License**: GPL-3.0

**What to mine**:
- Most feature-complete open-source Pokemon clone: overworld, tile movement, wild encounters, catching, turn-based battles, evolution, items, NPCs, quests.
- JSON-based monster/move/item definitions. Tiled map editor integration. Sprite animation system.
- Game design patterns (encounter tables, monster data format, battle state machine, evolution chains, item effects) transfer to any language.

**Relevance**: Best reference for "how a complete Pokemon-like game should be designed." Read the code even though it's Python — the game design is what matters.

---

### DusanFedorcak/mmo
- **Repo**: https://github.com/DusanFedorcak/mmo
- **Stack**: GDScript, Godot 3.x
- **Stars**: ~137
- **License**: MIT

**What to mine**:
- Server-authoritative 2D top-down game with tilemaps — closest structural match to our Godot client.
- Dual-channel networking: fast unreliable updates for world state + slow reliable updates for events (join, pickup, effects).
- Multiple tileset types (auto-tiles, atlas tiles, single tiles) with YSort.
- Inventory, health/damage, lobby/chat, A* pathfinding, NPC AI with GOAP.
- Only ~1,200 lines — easy to read cover to cover.

**Relevance**: The dual-channel networking approach is exactly what we need. Small enough to fully understand.

---

### bitECS
- **Repo**: https://github.com/NateTheGreatt/bitECS
- **Stack**: TypeScript/JavaScript
- **Stars**: ~1.2k
- **License**: MIT

**What to mine**:
- Ultra-high-performance Entity Component System using TypedArrays (Struct of Arrays pattern).
- ~5kb minzipped, zero dependencies. Works in Node or browser.
- Entities, components, queries, and systems with a lean declarative API.

**Relevance**: Ideal for structuring server-side game entities (characters, items, NPCs, monsters). Data-oriented design = fast tick processing.

---

### Gigax
- **Repo**: https://github.com/GigaxGames/gigax
- **Stack**: Python, Outlines (structured generation)
- **Stars**: ~336
- **HuggingFace models**: NPC-LLM-7B (Mistral-7B fine-tune), NPC-LLM-3_8B (Phi-3 fine-tune)

**What to mine**:
- Game NPC inference with structured output via Outlines — guarantees LLM output always conforms to a valid action schema.
- Fine-tuned NPC-specific models with sub-second GPU inference.
- Function-calling paradigm: NPC actions modeled as function calls for clean game engine integration.
- Vector DB memory for runtime quest generation.

**Relevance**: Closest open-source Inworld AI alternative. The structured generation approach (ensuring valid game actions) solves a real production problem. Study even if we use Claude — the action schema pattern transfers.

---

### PathFinding.js
- **Repo**: https://github.com/qiao/PathFinding.js
- **Stack**: JavaScript
- **Stars**: ~8k+
- **License**: MIT

**What to mine**:
- 10+ bundled pathfinders: A*, Dijkstra, Best-First, Jump Point Search, and more.
- Walkable/non-walkable grids, diagonal movement, weighted nodes.
- Runs on Node.js for server-side authoritative path calculation.

**Relevance**: Drop-in pathfinding for our server-side simulation loop.

---

### RPG-JS
- **Repo**: https://github.com/RSamaium/RPG-JS
- **Stack**: TypeScript (PixiJS rendering, Vue.js UI)
- **Stars**: ~1.5k
- **License**: MIT

**What to mine**:
- Framework for RPG/MMORPG with built-in multiplayer sync.
- Agones + Kubernetes scaling support. Zone-based processing and client-side prediction.
- Full tile map support with multiple layers, collision detection.
- Cross-platform input (keyboard, gamepad, mobile).

**Relevance**: If we ever want to skip building tile-based multiplayer infra from scratch, evaluate this as a foundation. Otherwise, mine for patterns.

---

### Godot-Synced
- **Repo**: https://github.com/Leonix/godot-synced
- **Stack**: GDScript, Godot 3.x
- **Stars**: ~11
- **License**: MIT

**What to mine**:
- High-level networking framework for authoritative server multiplayer.
- Server simulation at 60 ticks/sec, client input at 30 Hz, state reception at 20 Hz.
- Position/rotation interpolation, client-side prediction, lag compensation.
- Shared code between server simulation and client prediction (no duplication).

**Relevance**: Cleanest demo of tick-rate architecture (60/30/20 Hz separation) — directly maps to our three-loop design.

---

### VOYAGER
- **Repo**: https://github.com/MineDojo/Voyager
- **Stack**: Python, GPT-4, Minecraft/MineDojo
- **Stars**: ~5k+
- **License**: MIT

**What to mine**:
- Skill library architecture: agent builds an ever-growing library of executable code (skills) stored and retrieved for complex behaviors.
- Automatic curriculum: self-directed exploration without human intervention.
- Iterative prompting with environment feedback: agent gets execution errors and observations, then self-corrects.
- Code-as-action-space: actions represented as code, enabling temporally extended, compositional actions.

**Relevance**: The skill library pattern is directly applicable. Instead of re-reasoning every action, agents build up a repertoire. Study the closed-loop feedback architecture.

---

### GPTCache
- **Repo**: https://github.com/zilliztech/GPTCache
- **Stack**: Python
- **Stars**: ~7k+
- **License**: MIT

**What to mine**:
- Semantic caching for LLM responses. Converts queries to embeddings, uses vector similarity search against cached responses.
- Claims up to 100x latency reduction and 10x cost reduction.
- Configurable similarity thresholds.
- Integrates with LangChain and LlamaIndex.

**Relevance**: Directly addresses the "LLM too slow for game loop" problem. Many agent decisions are responses to similar situations — semantic caching can dramatically reduce actual LLM calls.

---

## Tier 3 — Bookmark, Clone Later

### OpenClaw-World
- **Repo**: https://github.com/ChenKuanSun/openclaw-world
- **Stack**: Three.js, Nostr relay, OpenClaw agents
- **Stars**: ~35
- **What it is**: 3D virtual room where OpenClaw AI agents walk, chat, and collaborate as animated avatars.
- **What to mine**: 20Hz game loop server tick, command queue with rate limiting, spatial grid partitioning, AOI (area-of-interest) filtering.

### Moltworld
- **Repo**: https://github.com/karanchawla/moltworld
- **Stack**: FastAPI backend, Phaser 3 frontend
- **Stars**: ~1
- **What it is**: 2D virtual world for OpenClaw agents. Agents join, move around, see nearby agents, communicate, explore themed locations.
- **What to mine**: Phaser 3 + AI agent integration. Humans spectate via browser.

### Reldens
- **Repo**: https://github.com/damian-pastorini/reldens
- **Stack**: JavaScript/Node.js, Phaser (client), Colyseus (server), MySQL
- **Stars**: ~546
- **What to mine**: Phaser + Colyseus MMORPG platform. Web admin panel for managing game content.

### Godotmon Project
- **Repo**: https://github.com/Maruno17/godotmon-project
- **Stack**: GDScript, Godot 4.4
- **Stars**: ~36
- **What to mine**: Pokemon mechanics in Godot 4 by the Pokemon Essentials creator (Maruno17). Monster-catching, raising, battling.

### Lance.gg
- **Repo**: https://github.com/lance-gg/lance
- **Stack**: JavaScript/Node.js
- **What to mine**: Client-side prediction, server reconciliation, interpolation/extrapolation, shadow objects. Best documentation of netcode math patterns.

### AgentVerse
- **Repo**: https://github.com/OpenBMB/AgentVerse
- **Stack**: Python
- **Stars**: ~4.7k
- **What to mine**: Multi-agent simulation framework. Built-in demos including a Pokemon game demo. Structured message passing between agents.

### Godot State Sync Demo
- **Repo**: https://github.com/empyreanx/godot-state-sync-demo
- **Stack**: GDScript, Godot 3.x
- **Stars**: ~166
- **What to mine**: State synchronization where server and client both run simulation. Linear interpolation for error correction. Sequence validation.

### YATI (Tiled Importer for Godot 4)
- **Repo**: https://github.com/Kiamo2/YATI
- **Stack**: GDScript, Godot 4
- **What to mine**: Imports Tiled .tmx/.tmj files into Godot. Essential for our Tiled-to-Godot asset pipeline.

### Miniplex
- **Repo**: https://github.com/hmans/miniplex
- **Stack**: TypeScript
- **What to mine**: Developer-friendly ECS with full TypeScript type safety. "Bring your own scheduler" philosophy fits our custom game loop.

### Excalibur-Tiled
- **Repo**: https://github.com/excaliburjs/excalibur-tiled
- **Stack**: TypeScript
- **What to mine**: Tiled JSON loading pipeline in TypeScript. Useful for server-side map loading.

### TacticalRPG
- **Repo**: https://github.com/MetabaronCZ/TacticalRPG
- **Stack**: TypeScript + React
- **What to mine**: Turn-based tactical combat state machines, action queue systems, grid-based positioning.

---

## What to Mine from Each (by System)

| System We Need | Primary Reference | Secondary |
|----------------|-------------------|-----------|
| **Agent cognition (brain)** | AI Town, generative_agents (already have) | VOYAGER (skill library) |
| **Agent memory** | AI Town, generative_agents | GPTCache (latency solution) |
| **Multiplayer networking** | Kaetram-Open | Colyseus, Godot Tiny MMO |
| **Tile-based world** | Kaetram-Open, DusanFedorcak/mmo | Tuxemon, YATI |
| **Turn-based combat** | Pokemon Showdown (`sim/`) | PokeRogue (phase system) |
| **Creature data modeling** | Pokemon Showdown (Pokedex data) | Tuxemon (JSON definitions) |
| **Item economy / progression** | PokeRogue | Kaetram-Open |
| **ECS for entities** | bitECS | Miniplex |
| **Pathfinding** | PathFinding.js | DusanFedorcak/mmo (A*) |
| **Godot client patterns** | Godot Tiny MMO | DusanFedorcak/mmo, Godot-Synced |
| **State sync / interpolation** | Godot-Synced | State Sync Demo, Lance.gg |
| **Channel adapters** | openclaw (already have) | — |
| **NPC action schemas** | Gigax | VOYAGER |
| **Tiled map pipeline** | YATI (Godot), Excalibur-Tiled (TS) | Kaetram-Open |
| **Multi-agent scaling** | Project Sid (paper only) | AgentVerse |
| **LLM cost reduction** | GPTCache | Gigax (local fine-tuned models) |

---

## What People Want (Community Demand Research)

### Top Demands from Reddit, HN, AI Town reactions, OpenClaw community, gaming surveys

1. **Persistent memory** — NPCs remember you across sessions. Relationships that build over real time.
2. **Autonomous life sim** — Agents live their own lives when you're not watching. Schedules, goals, social dynamics.
3. **Emergent narrative** — Stories that arise naturally from agent interactions, not pre-scripted branches.
4. **Spectator/voyeur mode** — Just watch an AI world run itself. This came up everywhere.
5. **Dramatic tension** — Game of Thrones-level intrigue, NOT tooth-brushing daily routines. People found Stanford demo boring.
6. **Survival + goal mechanics** — Agents need food, shelter, mates. Build families and communities.
7. **Natural conversation** — Talk to NPCs like real people, not through menus.
8. **Emotional depth** — NPCs with real emotional states that color memories (grudges, joy, trauma).
9. **Custom characters** — Design your own character personality, send it to interact with others' characters.
10. **Deception + social games** — Agents trying to convince humans they're real. Social deduction mechanics.
11. **Cross-world portability** — Bring characters to meet other people's characters.
12. **Tycoon/management layer** — Zoo Tycoon, city-builder where AI agents are the citizens.
13. **Local/self-hosted** — No cloud API dependency.
14. **Cheap at scale** — Stanford's 25 agents cost ~$1K/3 days. People want hundreds of agents affordably.
15. **Hook into existing games** — Multiple people asked to connect this to Stardew Valley, Morrowind, etc.

### What People Hated About Existing Projects
- AI Town agents were "rectangles moving in random directions except when ChatGPT shits out several screens of text"
- GPT returning both sides of a conversation instead of one character's line
- Agents walking into the sea (pathfinding failures)
- "Mostly performative" autonomy (Moltbook was exposed as partially faked)
- Boring daily routines with no stakes or drama
- Context window resets killing narrative investment

### The Core Unsolved Tension
**Emergence requires giving up control, but games require structure.** Too little autonomy = boring puppets. Too much = agents abandon their goals and break immersion. Our "autonomy dial" (FULL_AUTO / GUIDED / DIRECTED / MANUAL) directly addresses this — that's a real differentiator.

### Market Signal
- 99% of gamers said AI NPCs would enhance gameplay (Inworld AI survey)
- 79% would spend more time playing
- 81% would spend more money
- Nobody has shipped: multiplayer + autonomous agents + Pokemon aesthetics + text control from messaging apps

---

## Key Commercial Projects to Watch

| Project | What It Does |
|---------|-------------|
| **inZOI** (Krafton) | Life sim with "Smart Zois" powered by NVIDIA ACE. NPCs develop inner thoughts, make autonomous decisions. |
| **AI People** (GoodAI) | Sandbox where AI NPCs autonomously think, react, speak, dream, pursue goals. |
| **Midsommar** | Life sim from creators of XCOM/The Sims. AI creates characters with personal motivations and evolving relationships. |
| **Futurable** (AIBrain) | Every character is a fully autonomous AI, either NPC or PC. |
| **NVIDIA ACE** | Avatar Cloud Engine for autonomous game characters. Deployed in PUBG, Naraka: Bladepoint. |

---

## Key Research Papers & Resources

| Resource | URL |
|----------|-----|
| Project Sid (PIANO architecture, 50-1000 agents) | https://arxiv.org/abs/2411.00114 |
| Unbounded (Dual-agent infinite game) | https://arxiv.org/html/2410.18975v1 |
| Generative Agents (original Stanford paper) | https://arxiv.org/abs/2304.03442 |
| Survey: LLM-Based Game Agents | https://arxiv.org/html/2404.02039v1 |
| awesome-LLM-game-agent-papers | https://github.com/git-disl/awesome-LLM-game-agent-papers |
| ai-game-devtools (curated list) | https://github.com/Yuan-ManX/ai-game-devtools |
| Why no mainstream AI NPC games yet (Marek Rosa) | https://blog.marekrosa.org/2024/05/why-havent-we-seen-any-mainstream-games/ |
| The NeverEnding Game (a16z) | https://a16z.com/the-neverending-game-how-ai-will-create-a-new-category-of-games/ |
