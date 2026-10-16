# Super World - Competitor Research

## What We're Building
A multiplayer game with Pokemon-like aesthetics where players control characters by giving them text instructions (via text, Telegram, etc.). Characters act autonomously as much as possible.

---

## Source 1: Generative Agents (Stanford Research - Python)

**What it is**: The original Stanford paper implementation. 25 AI agents living in a tile-based town called Smallville. Agents plan their days, have conversations, form memories, and reflect.

### Architecture
- **Backend**: Python simulation server (`reverie.py`)
- **Frontend**: Django web app rendering a tile-based world
- **LLM**: OpenAI GPT-3.5/4 for all cognition
- **World**: 70x40 tile grid (Tiled map editor), each tile 48x48px

### Agent Cognitive Architecture (THE KEY INSIGHT)
Each agent has 3 memory systems + 6 cognitive modules:

**Memory Systems**:
1. **Spatial Memory** - Hierarchical tree: World > Sector > Arena > Object
2. **Associative Memory (Memory Stream)** - Long-term storage of events, thoughts, chats as `ConceptNode`s with Subject-Predicate-Object triples + embeddings + importance scores
3. **Scratch (Working Memory)** - Current state: position, action, plan, conversation state, perception radius

**Cognitive Modules**:
1. **Perceive** - See events within 4-tile radius, keep top 3 by distance, score importance via LLM
2. **Retrieve** - Score memories by `0.5*recency + 2*relevance + 3*importance`, return top 30
3. **Plan** - 3-level decomposition: Day > Hours > 5-min subtasks (just-in-time refinement)
4. **Reflect** - Triggered by accumulated importance. Generate focal points > retrieve context > produce insights
5. **Execute** - A* pathfinding to target tile, move 1 tile/tick
6. **Converse** - 8-turn alternating dialog, both agents retrieve context per turn

### Simulation Loop (per tick = 10 game-seconds)
```
1. Wait for frontend sync
2. Clear stale object events
3. Update all agent positions on tile grid
4. For each agent: perceive > retrieve > plan > reflect > execute
5. Write movement JSON for frontend
6. Advance clock 10 seconds
```

### Key Takeaways for Our Game
- **Memory retrieval scoring** (recency + relevance + importance) is the secret sauce
- **Hierarchical planning** (day > hour > minute) prevents LLM overload
- **Perception bottleneck** (4 tiles, 3 events max) is realistic and cost-effective
- **Reflection system** creates emergent behavior from accumulated experiences
- **SPO triples + embeddings** = structured + semantic memory search
- Each tick = ~3-8 LLM calls per agent (expensive at scale)

---

## Source 2: Smallville (Java Reimplementation)

**What it is**: A clean Java reimplementation of the Generative Agents paper. More modular and production-oriented.

### Architecture
- **Backend**: Java 17 + Javalin (lightweight web framework)
- **LLM**: OpenAI ChatGPT API (with LocalAI fallback)
- **Embeddings**: Local BERT (not OpenAI) - cheaper semantic search
- **NLP**: Stanford CoreNLP for entity extraction
- **Size**: ~3,100 lines of Java across 87 files

### Key Differences from Stanford Original

| Feature | Stanford (Python) | Smallville (Java) |
|---------|------------------|-------------------|
| Memory scoring | `0.5*recency + 2*relevance + 3*importance` | `1*recency + 1*importance + 1*relevance` |
| Embeddings | OpenAI API (per-call cost) | Local BERT (free, fast) |
| Planning | 3-level decomposition | 2-level (long-term + short-term) |
| Tick rate | 10 seconds game time | 1 minute game time |
| Architecture | Monolithic scripts | Chain of Responsibility pattern |
| Frontend comms | JSON files in temp dir | REST API + Event Bus |

### Agent Update Pipeline (Chain of Responsibility)
```
UpdateMemoryWeights > UpdatePlans > UpdateCurrentActivity > UpdateConversation > UpdateReflection
```
Each handler can short-circuit or trigger the next. Clean, testable, extensible.

### Memory Types
1. **Characteristic** - Fixed personality traits (recency always 0.5)
2. **Observation** - Events witnessed (exponential decay: 1%/second)
3. **Plan** - Future actions (SHORT_TERM, MID_TERM, LONG_TERM)
4. **Reflection** - High-level insights (recency always 1.0 - always fresh)

### Temperature Strategy (smart cost optimization)
- 0.1: Memory ranking (deterministic)
- 0.2: Reaction decisions
- 0.5: Activities, traits
- 0.7: Plans, conversations
- 0.8: Reflections (most creative)

### Key Takeaways for Our Game
- **Chain of Responsibility** for agent updates is cleaner than monolithic cognitive loop
- **Local BERT embeddings** instead of OpenAI = massive cost savings
- **Event Bus (pub/sub)** decouples simulation from rendering/networking
- **YAML prompt templates** separate prompt engineering from code
- **Exponential decay** for memory recency is elegant and tunable

---

## Source 3: OpenClaw (TypeScript/Node.js)

**What it is**: NOT a game - it's a multi-channel AI assistant platform. But its architecture is deeply relevant for our networking/multiplayer layer.

### Architecture
- **Language**: TypeScript/ESM, Node.js 22+
- **Core**: WebSocket gateway server managing channels, sessions, agents
- **Size**: 3,665 TS files, 122K+ lines
- **Pattern**: Plugin-based, event-driven, local-first

### What's Relevant for Our Game

**Multi-Channel Input (Telegram, Discord, WhatsApp, etc.)**:
- Unified `ParsedMessage` format from any channel
- Channel plugins with standard adapters (config, messaging, outbound, security)
- DM pairing flow (4-digit codes) for auth
- This is EXACTLY what we need for "control your character from Telegram"

**Session Persistence**:
- File-based JSON sessions with atomic writes
- Crash recovery from transcripts
- Per-agent isolated state

**Networking Protocol**:
- WebSocket RPC with correlation IDs
- Request/Response/Event frame types
- Heartbeat (30s tick), auto-reconnect with backoff
- Device authentication (Ed25519 signatures)
- TLS with certificate pinning

**Agent Tool Execution Loop**:
- Stream-based: send prompt > receive tool calls > execute > loop
- Cancellation via AbortSignal
- Timeout enforcement

### Key Takeaways for Our Game
- **Channel plugin architecture** = support Telegram, Discord, web, etc. from day 1
- **WebSocket RPC protocol** with correlation IDs is battle-tested for real-time
- **Session persistence** pattern (JSON files + atomic writes) is simple and reliable
- **Routing system** (channel + account + sender > agent) maps to our player > character routing
- **Streaming results** pattern good for showing character actions in real-time

---

## Cross-Cutting Analysis: What to Steal

### From Generative Agents (steal the brain)
- Memory Stream with SPO triples + embeddings
- 3-factor retrieval scoring (recency, relevance, importance)
- Hierarchical planning (day > hour > 5-min)
- Perception bottleneck (limited attention)
- Reflection system (importance accumulator > synthesis)
- Tile-based world with hierarchical addresses

### From Smallville (steal the engineering)
- Chain of Responsibility for agent update pipeline
- Local BERT embeddings (not OpenAI per-call)
- Temperature-stratified prompting
- Event Bus for decoupled architecture
- YAML prompt templates
- Clean memory type hierarchy (Characteristic, Observation, Plan, Reflection)

### From OpenClaw (steal the networking)
- Channel plugin system for multi-platform input
- WebSocket RPC protocol
- Session persistence with crash recovery
- Device auth + DM pairing
- Routing (input source > game character)
- Streaming action results to clients

---

## What None of Them Have (Our Innovation Space)

1. **Multiplayer** - None support multiple human players
2. **Player Instructions** - No mechanism for human directives to agents
3. **Combat/Game Mechanics** - No HP, items, skills, encounters
4. **Real-time Action** - All are turn-based simulations
5. **Economy** - No trading, crafting, resources
6. **Progression** - No leveling, skill trees, evolution
7. **World Events** - No dynamic world events, weather, seasons
8. **Social Systems** - No parties, guilds, rivalries beyond conversation
