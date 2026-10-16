# Super World - Tech Stack Decision

## Stack: TypeScript Server + Godot 4 Client

### Architecture Split
- **Server side**: TypeScript monorepo (game logic, agent brains, networking, persistence, channel adapters)
- **Client side**: Godot 4 / GDScript (rendering, input, audio, effects) — one project exports to Web, iOS, Android, Desktop

### Why This Split

**Server in TypeScript:**
1. OpenClaw proves TS can handle complex agent systems at scale (122K+ lines)
2. Mature ecosystem for networking (ws), LLM APIs, databases, messaging bots
3. Type safety for game logic, memory systems, and protocol definitions
4. One language for server, agent brain, channel adapters, and tooling

**Client in Godot 4:**
1. One project → native exports for Web (WASM), iOS, Android, Desktop
2. True native mobile performance (not a web wrapper like Capacitor)
3. Built-in TileMap system, animation state machines, particle effects, shaders
4. Visual scene editor for level/map design
5. Built-in camera system (smooth follow, zoom, screen shake)
6. Unified input abstraction (touch, keyboard, gamepad)
7. Built-in audio engine with spatial audio
8. Built-in WebSocket client for server communication
9. GDScript is simple and purpose-built for games — fast iteration in the editor

### Why NOT alternatives
- **Phaser + Capacitor**: Web wrapper for mobile = worse performance, no native feel, no editor tooling
- **Unity**: C# server or split stack, heavy runtime, licensing concerns
- **Unreal**: Massive overkill for 2D Pokemon-style game
- **React Native + Canvas**: Not built for games, poor animation/rendering perf
- **Flutter + Flame**: Immature game ecosystem, Dart not ideal for game logic

---

## Core Dependencies

### Server (TypeScript Monorepo)

| Layer | Technology | Why |
|-------|-----------|-----|
| **Runtime** | Node.js 22+ / Bun | Fast, mature, WebSocket native |
| **Language** | TypeScript (strict) | Type safety across server stack |
| **Monorepo** | Turborepo + pnpm workspaces | Fast builds, shared deps |
| **Game Server** | Custom WebSocket server (ws) | Real-time multiplayer, tick-based |
| **Database** | SQLite (via better-sqlite3) + Redis | Local-first persistence + pub/sub |
| **LLM** | Anthropic Claude API (primary) | Best reasoning for agent cognition |
| **Embeddings** | Local (Transformers.js / ONNX) | Free semantic search, no API cost per query |
| **Vector Store** | SQLite + custom cosine similarity | Simple, no external deps |
| **Channel Adapters** | grammy (Telegram), discord.js | Player input from messaging platforms |
| **API** | Hono (lightweight HTTP) | REST endpoints for admin/debug |
| **Testing** | Vitest | Fast, TS-native |
| **Maps** | Tiled (editor) → export to Godot + server | Proven tile-based world design |

### Client (Godot 4)

| Layer | Technology | Why |
|-------|-----------|-----|
| **Engine** | Godot 4.3+ | Free, open source, multi-platform |
| **Language** | GDScript | Native to Godot, fast iteration, simple |
| **Rendering** | Godot 2D renderer | TileMaps, sprites, particles, shaders |
| **Networking** | WebSocketPeer (built-in) | Native WS client, auto-reconnect |
| **UI** | Godot Control nodes | Chat panel, status bars, menus, HUD |
| **Audio** | AudioStreamPlayer2D | Spatial audio, music, SFX |
| **Input** | InputMap | Touch, keyboard, gamepad unified |
| **Maps** | TileMap + TileSet | Import from Tiled or build in editor |
| **Export targets** | Web (WASM), iOS, Android, Desktop | One project, all platforms |

---

## Architecture Overview

```
                    [Telegram Bot]  [Discord Bot]  [Godot Client]
                         |              |          (Web/iOS/Android)
                         |              |              |
                         v              v              v
                    +----------------------------------+
                    |     Channel Adapter Layer         |
                    |  (normalize input to commands)    |
                    +----------------------------------+
                                    |
                                    v
                    +----------------------------------+
                    |        Game Server (WS)           |
                    |   - Simulation loop (20 TPS)      |
                    |   - World state management        |
                    |   - Player > Character routing    |
                    |   - Action queue processing       |
                    |   - State delta broadcasting      |
                    +----------------------------------+
                           |                |
                           v                v
                +----------------+  +------------------+
                |  Agent Brain   |  |   Game Systems   |
                | (per character)|  | - Movement/Path  |
                | - Memory       |  | - Combat         |
                | - Planning     |  | - Inventory      |
                | - Perception   |  | - World Events   |
                | - Reflection   |  | - NPC Spawning   |
                | - Conversation |  | - Economy        |
                +----------------+  +------------------+
                        |
                        v
                +----------------+
                |   LLM Layer    |
                | - Claude API   |
                | - Prompt Mgmt  |
                | - Cost Control |
                | - Caching      |
                +----------------+
```

## Client-Server Protocol

The Godot client is a **thin client** — zero game logic, pure rendering + input.

```
Client → Server:
  - player_command: { text: "go to the bakery and buy bread" }
  - player_move: { direction: "north" }  (direct WASD/touch input)
  - player_interact: { target: "npc_baker" }
  - player_chat: { message: "hello!" }

Server → Client:
  - world_state_delta: { characters: [...], objects: [...], events: [...] }
  - character_action: { id, position, animation, emoji, speech_bubble }
  - conversation_update: { participants: [...], messages: [...] }
  - notification: { type: "quest", text: "..." }
```

All messages are JSON over WebSocket. The protocol is engine-agnostic — if we ever swap the client, the server doesn't change.

## Three-Loop Architecture (from GAME_LOOP_RESEARCH.md)

| Loop | Rate | Runs On | Does | LLM? |
|------|------|---------|------|------|
| **Render** | 60fps | Godot client | Interpolation, sprites, UI, audio | No |
| **Simulation** | 20 TPS | TS server | Physics, movement, state, networking | No |
| **Cognition** | Async per-agent | TS server | Perceive, plan, reflect, decide | Yes |
