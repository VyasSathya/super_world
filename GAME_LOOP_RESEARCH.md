# Game Loop Research for Super World

> Autonomous multiplayer game with Pokemon feel, text-controlled characters, LLM-driven autonomy.
> Mining: OpenClaw, Smallville, Stanford Generative Agents, Project Sid, Unbounded, and canonical game loop literature.

---

## Table of Contents

1. [Codebase Findings](#codebase-findings)
2. [Canonical Game Loop Patterns](#canonical-game-loop-patterns)
3. [LLM Agent Loop Patterns](#llm-agent-loop-patterns)
4. [Architecture Synthesis: What Super World Needs](#architecture-synthesis)
5. [Proposed Dual-Loop Architecture](#proposed-dual-loop-architecture)
6. [Key Design Decisions](#key-design-decisions)
7. [Sources](#sources)

---

## 1. Codebase Findings <a name="codebase-findings"></a>

### OpenClaw — Multi-Channel AI Agent Gateway

**Not a game engine.** OpenClaw is a messaging orchestration platform (Discord, Telegram, Slack, Signal, etc.) with AI agent routing. However, it's directly relevant for our **input layer** — players control characters via text/telegraph/messaging, and OpenClaw shows how to:

- Route messages from multiple channels to a single agent
- Handle identity/auth across platforms
- Manage skill/tool execution from natural language
- Orchestrate multi-channel agent responses

**Takeaway:** Use OpenClaw's multi-channel architecture as a reference for the input/command layer. Players send instructions via text → the system routes to their character agent.

---

### Smallville (nmatter1 fork) — Turn-Based Agent Simulation

**Architecture:** Java REST API server with synchronous, sequential agent updates.

**Simulation Tick:**
- Turn-based (not real-time). Time advances by configurable duration (default 1 minute) per tick.
- Triggered externally via `POST /state` endpoint.
- `SimulationTime.update()` advances global clock, then each agent is updated sequentially.

**Agent Update Pipeline (Chain of Responsibility):**
```
UpdateMemoryWeights → UpdatePlans → UpdateCurrentActivity → UpdateConversation → UpdateReflection
```

Each step in the chain:
1. **UpdateMemoryWeights** — LLM ranks unweighted memories by importance
2. **UpdatePlans** — Checks if plans need updating; generates long-term + short-term plans
3. **UpdateCurrentActivity** — LLM decides current action + location change
4. **UpdateConversation** — Conditionally triggers conversation if observation mentions another agent
5. **UpdateReflection** — Threshold-based: reflects when sum of recent memory importance exceeds cutoff

**LLM Calls:** Synchronous, blocking, sequential. No batching. Each agent waits for all its LLM calls before the next agent starts. Retry with 2-second delays.

**Reactive Updates:** `POST /memories` with `reactable=true` triggers out-of-cycle partial update (Plans → Conversation → maybe CurrentActivity). Skips memory weighting and reflection.

**Key Files:**
| Component | File | Lines |
|-----------|------|-------|
| Main tick | `SimulationService.java` | 127-138 |
| Update chain | `UpdateService.java` | 44-63 |
| LLM calls | `ChatGPT.java` | 32-66 |
| Reflection threshold | `UpdateReflection.java` | 12-29 |
| World state | `World.java` | 72-77 |

**Limitations for us:**
- Fully sequential = doesn't scale to many agents
- No real-time element = no game feel
- No spatial simulation or physics
- No multiplayer/networking

---

### Stanford Generative Agents — Step-Based Spatial Simulation

**Architecture:** Python backend + Phaser.js frontend, coordinated via JSON files.

**Simulation Loop:**
```
ReverieServer.start_server()
├─ Loop while steps remain:
│  ├─ Wait for environment/{step}.json from frontend
│  ├─ For each persona:
│  │  ├─ persona.move()
│  │  │  ├─ perceive(maze)     — sense nearby events (vision_r=4 tiles)
│  │  │  ├─ retrieve(perceived) — cosine similarity memory search
│  │  │  ├─ plan(...)          — decide action or reaction
│  │  │  │  ├─ _long_term_planning()   (new day only)
│  │  │  │  ├─ _determine_action()     (when current action expires)
│  │  │  │  └─ _should_react()         (when perceiving another agent)
│  │  │  │     ├─ _chat_react()        (generate conversation)
│  │  │  │     └─ _wait_react()        (insert wait)
│  │  │  ├─ reflect()          — create higher-level thoughts
│  │  │  └─ execute()          — A* pathfinding, return next tile
│  │  └─ Return (next_tile, emoji, description)
│  ├─ Update tile positions
│  ├─ Write movement/{step}.json for frontend
│  ├─ step += 1; curr_time += sec_per_step
│  └─ Sleep 0.1s
```

**Time Model:** Discrete steps. Each step = `sec_per_step` seconds of game time. Frontend and backend sync via JSON files on disk.

**Spatial System:**
- 2D tile grid with hierarchical addressing: `world > sector > arena > game_object`
- Collision tiles for pathfinding
- Tiles track events (who's doing what where)
- A* pathfinding to navigate

**Agent Interactions:**
- Co-location triggers conversation checks
- `chatting_with_buffer` cooldown (800 steps) prevents re-engaging
- Both agents record conversation in their memory stream
- Conversations have calculated durations inserted into both schedules

**Memory Architecture:**
- Spatial memory (map knowledge)
- Associative memory (events, thoughts, conversations) with embedding-based retrieval
- Scratch memory (working state: current action, planned path, schedule)

**Key Hyperparameters:**
```
vision_r = 4            # tiles
att_bandwidth = 3       # max events perceived/step
retention = 5           # recent events in working memory
recency_decay = 0.99    # memory decay
importance_trigger_max = 150  # reflection trigger
```

**What's great for us:**
- The perceive → retrieve → plan → reflect → act pipeline is battle-tested
- Hierarchical spatial addressing is elegant
- Memory stream with importance scoring + recency decay
- Conversation system with cooldowns

**What doesn't work for us:**
- Sequential agent updates (one at a time)
- JSON file-based frontend↔backend sync (not real-time)
- No networking/multiplayer
- No physics or real-time game loop
- Step-based = no interpolation/smooth movement

---

## 2. Canonical Game Loop Patterns <a name="canonical-game-loop-patterns"></a>

### The Four Progressions (Gaffer on Games + Game Programming Patterns)

**1. Simple Loop** — `processInput(); update(); render();` — runs uncontrolled, speed varies with hardware.

**2. Fixed Timestep with Sleep** — Caps framerate but can't recover if processing exceeds budget.

**3. Variable Timestep** — `update(elapsed)` — adapts to hardware but creates non-deterministic physics. **Never use for simulation.**

**4. Fixed Update + Variable Render (THE ANSWER):**
```
accumulator += frameTime;
while (accumulator >= dt) {
    previousState = currentState;
    simulate(currentState, t, dt);
    t += dt;
    accumulator -= dt;
}
alpha = accumulator / dt;
renderState = lerp(previousState, currentState, alpha);
render(renderState);
```

**Key properties:**
- Simulation runs at fixed rate (deterministic, networkable)
- Rendering runs at display rate (smooth)
- Interpolation eliminates visual stuttering
- Accumulator clamped to 0.25s max prevents spiral of death
- **This is the pattern every serious game uses**

### Why Fixed Timestep Matters for Us

1. **Deterministic simulation** — same inputs → same outputs → networkable via state sync or lockstep
2. **Decoupled from LLM latency** — AI decisions happen at their own pace, simulation keeps ticking
3. **Physics stability** — consistent behavior regardless of frame rate
4. **Multiplayer** — clients can predict and interpolate

---

## 3. LLM Agent Loop Patterns <a name="llm-agent-loop-patterns"></a>

### Pattern A: Perceive-Plan-Act-Reflect (Stanford Generative Agents)

```
Every step:
  perceive → retrieve → plan → reflect → act
```

**Pros:** Simple, proven, comprehensive cognitive model.
**Cons:** LLM call per step per agent = extremely slow at scale. Sequential.

### Pattern B: PIANO Architecture (Project Sid — 50-1000 agents)

```
Parallel modules running concurrently per agent:
  Memory | Action Awareness | Goal Generation | Social Awareness
  Talking | Skill Execution | Cognitive Controller

Cognitive Controller = information bottleneck that synthesizes and broadcasts
Fast reflexes = non-LLM neural networks
Slow reasoning = async LLM calls
```

**Key insight:** Task stratification. "Slow mental processes (self-reflection, planning) should NOT block agents from responding to immediate threats." Different cognitive tasks run at different frequencies:
- **Fast (every tick):** movement, collision, basic reactions — NO LLM
- **Medium (every few seconds):** action selection, social awareness — small model or cached
- **Slow (every 30s-minutes):** planning, reflection, conversation — full LLM

**Pros:** Scales to 1000 agents. Real-time. Parallel.
**Cons:** Complex to implement. Requires multiple model tiers.

### Pattern C: Dual Agent (Unbounded — Infinite Game)

```
World Simulation Agent — environment, narrative, character state
User Model Agent — player interactions, story choices, character actions

Two LLMs collaborate:
  World Agent generates scene → User Model interprets player input → World Agent responds
```

**Pros:** Clean separation of concerns. Good for narrative-heavy games.
**Cons:** Two LLM calls per interaction. Not great for many simultaneous agents.

### Pattern D: Iterative Plan-Observe-Reflect (Research Consensus)

```
Loop:
  1. Plan — generate strategy from beliefs + goals
  2. Act — execute planned action
  3. Observe — perceive environment changes
  4. Reflect — analyze outcomes, update beliefs

Plan frequency adapts to context:
  - Routine activities: plan once, act many times
  - Interruptions: re-plan immediately
  - Conversations: reactive, low-latency
```

**Pros:** Adaptive frequency reduces LLM calls. Natural for humans.
**Cons:** Needs good interrupt/priority system.

---

## 4. Architecture Synthesis: What Super World Needs <a name="architecture-synthesis"></a>

### Requirements Matrix

| Requirement | Source Pattern |
|------------|---------------|
| Real-time game feel (Pokemon aesthetic) | Fixed timestep game loop |
| Autonomous character behavior | Generative Agents perceive→plan→act |
| Text/messaging input from players | OpenClaw multi-channel routing |
| Scale to many characters | PIANO task stratification |
| Multiplayer networking | Fixed timestep + state sync |
| Smooth movement/animation | Interpolated rendering |
| Persistent memory/personality | Generative Agents memory stream |
| Conversations between characters | Smallville conversation system |
| Player can observe while character acts | Dual loop (sim + render) |

### The Core Tension

**Game loops need to be fast** (16ms per frame, 60fps) — no room for LLM calls.
**Agent cognition is slow** (100ms-5000ms per LLM call) — can't fit in a game tick.

**Solution:** Three-tier loop architecture with different tick rates.

---

## 5. Proposed Dual-Loop Architecture <a name="proposed-dual-loop-architecture"></a>

```
┌─────────────────────────────────────────────────────┐
│                   RENDER LOOP                        │
│              (Variable rate, ~60fps)                  │
│                                                      │
│  Interpolate positions, animate sprites,             │
│  render UI, display chat bubbles                     │
│  Pure display — NO game logic                        │
└──────────────────────┬──────────────────────────────┘
                       │ reads interpolated state
┌──────────────────────┴──────────────────────────────┐
│               SIMULATION LOOP                        │
│           (Fixed timestep, ~20-30 ticks/sec)         │
│                                                      │
│  Per tick:                                           │
│    1. Process player commands (from input queue)     │
│    2. Apply physics/movement (pathfinding steps)     │
│    3. Check spatial triggers (co-location, events)   │
│    4. Apply pending AI decisions (from cognition)    │
│    5. Update world state                             │
│    6. Broadcast state delta to network               │
│                                                      │
│  NO LLM calls. Deterministic. Networkable.           │
└──────────────────────┬──────────────────────────────┘
                       │ reads/writes via async queues
┌──────────────────────┴──────────────────────────────┐
│              COGNITION LOOP                          │
│        (Variable rate, per-agent async)              │
│                                                      │
│  Three frequency tiers per agent:                    │
│                                                      │
│  FAST (every 1-2 sim ticks, no LLM):                │
│    - React to immediate stimuli                      │
│    - Follow current path                             │
│    - Execute current action                          │
│    - Process player command into action              │
│                                                      │
│  MEDIUM (every 5-15 seconds, small/cached model):    │
│    - Perceive environment changes                    │
│    - Evaluate if current plan still valid            │
│    - Social awareness check                          │
│    - Decide to initiate conversation                 │
│                                                      │
│  SLOW (every 30s-5min, full LLM):                   │
│    - Generate/revise long-term plan                  │
│    - Deep reflection on memories                     │
│    - Complex conversation generation                 │
│    - Goal re-evaluation                              │
│    - Interpret complex player instructions           │
│                                                      │
│  Results queued → simulation loop applies next tick  │
└─────────────────────────────────────────────────────┘
```

### Data Flow

```
Player Input (text/telegram/discord)
    │
    ▼
Input Queue ──────────────────────────────┐
    │                                      │
    ▼                                      ▼
Cognition Loop                    Simulation Loop
(interpret complex instructions)  (apply simple commands immediately)
    │                                      │
    ▼                                      ▼
Decision Queue ──────────────────► Apply to world state
                                           │
                                           ▼
                                  State Delta → Network → Other clients
                                           │
                                           ▼
                                  Render Loop (interpolate + display)
```

### Agent State Machine (Per Character)

```
States:
  IDLE        — standing, looking around (perceive-only mode)
  MOVING      — following A* path to destination
  ACTING      — performing action at location (cooking, reading, etc.)
  CHATTING    — in conversation with another character
  EXECUTING   — carrying out player's explicit instruction
  THINKING    — waiting for LLM response (shows "..." bubble)

Transitions driven by:
  - Player commands (override current state)
  - Cognition loop decisions (autonomous behavior)
  - Spatial triggers (bump into someone → conversation check)
  - Timer expiry (action complete → re-evaluate)
```

### Memory Architecture (from Generative Agents, adapted)

```
Per Agent:
  Working Memory (scratch)
    - Current action, target, path
    - Recent perceptions (last 5)
    - Active conversation
    - Player's last instruction

  Short-Term Memory (session)
    - Today's events with importance scores
    - Recent conversations
    - Current goals and plans

  Long-Term Memory (persistent, vector DB)
    - All past events with embeddings
    - Reflections and insights
    - Relationship scores with other agents
    - Personality traits and preferences

  Retrieval: cosine similarity + recency decay + importance weighting
```

---

## 6. Key Design Decisions <a name="key-design-decisions"></a>

### Decision 1: Simulation Tick Rate

**Recommendation: 20 ticks/second (50ms per tick)**

- Fast enough for smooth movement (with render interpolation)
- Slow enough to be cheap computationally
- Standard for multiplayer games (comparable to Minecraft's 20 TPS)
- Deterministic: all clients simulate at same rate

### Decision 2: How Player Commands Enter the Loop

**Recommendation: Dual-path processing**

- **Simple commands** ("go north", "pick up item") → parsed locally, applied next sim tick
- **Complex commands** ("go to the store and buy supplies for dinner") → sent to cognition loop for LLM interpretation → becomes a plan → actions queue into sim loop over time

### Decision 3: How Many Agents Can Run

**Bottleneck is LLM calls, not simulation ticks.**

At 20 TPS, simulation can handle hundreds of agents easily (just position updates + pathfinding).

For cognition:
- Batch LLM calls per tick (all agents that need decisions)
- Use model tiers: fast/small model for routine decisions, full model for complex ones
- Cache common decision patterns
- Stagger cognition across ticks (not all agents think simultaneously)

**Target: 50-100 active agents per server, with degraded cognition frequency under load.**

### Decision 4: Networking Model

**Recommendation: Authoritative server + client prediction**

- Server runs simulation loop (source of truth)
- Clients render + predict movement (interpolation)
- Player inputs sent to server → server applies → broadcasts state
- State delta sync (not full state) for bandwidth

### Decision 5: When Agents Act Autonomously vs Wait for Player

**Recommendation: Autonomy dial per agent**

```
Player sets autonomy level:
  FULL_AUTO  — agent makes all decisions, player observes
  GUIDED     — agent acts on its own but follows player's high-level goals
  DIRECTED   — agent waits for player commands, fills in details autonomously
  MANUAL     — agent only does exactly what player says
```

Default: GUIDED. Player sets goals ("become the best chef in town"), agent figures out how.

### Decision 6: Conversation System

**From Generative Agents, adapted for real-time:**

1. Co-location detection (sim loop, every tick)
2. Conversation initiation check (cognition loop, medium frequency)
3. If two agents should talk → both enter CHATTING state
4. Conversation generated by LLM (cognition loop, slow frequency)
5. Chat messages displayed as speech bubbles (render loop)
6. Cooldown buffer prevents re-engaging (800 ticks ≈ 40 seconds)

**Player involvement:** If player's character enters conversation, player sees it in real-time and can respond via text input. Their responses feed into the conversation generation.

---

## 7. Sources <a name="sources"></a>

### Codebases Explored
- [OpenClaw](https://github.com/openclaw/openclaw) — Multi-channel AI agent gateway
- [Smallville (nmatter1)](https://github.com/nmatter1/smallville) — Turn-based agent simulation
- [Generative Agents (Stanford)](https://github.com/joonspk-research/generative_agents) — Spatial agent simulation

### Canonical Game Loop References
- [Game Programming Patterns: Game Loop](https://gameprogrammingpatterns.com/game-loop.html)
- [Gaffer on Games: Fix Your Timestep!](https://www.gafferongames.com/post/fix_your_timestep/)

### Research Papers & Projects
- [Project Sid: Many-agent simulations toward AI civilization](https://arxiv.org/html/2411.00114v1) — PIANO architecture, 50-1000 agents
- [Unbounded: A Generative Infinite Game](https://arxiv.org/html/2410.18975v1) — Dual-agent game engine
- [Generative Agents: Interactive Simulacra of Human Behavior](https://ar5iv.labs.arxiv.org/html/2304.03442) — Original Stanford paper
- [A Survey on Large Language Model-Based Game Agents](https://arxiv.org/html/2404.02039v1)

### Industry Context
- [Beyond Dialogue: The 2026 Shift to Agentic AI NPC Systems](https://techplustrends.com/2026-agentic-ai-npc-systems/)
- [Leveraging Agentic AI in Games (Databricks)](https://www.databricks.com/blog/leveraging-agentic-ai-games)
- [AI Agents in Video Games (Inworld)](https://inworld.ai/blog/ai-agents-in-video-games-current-and-future-state)
- [Designing Agentic Loops (Simon Willison)](https://simonwillison.net/2025/Sep/30/designing-agentic-loops/)

---

## TL;DR — The Game Loop for Super World

**Three loops, three speeds:**

| Loop | Rate | Does | LLM? |
|------|------|------|------|
| **Render** | 60fps | Interpolation, sprites, UI | No |
| **Simulation** | 20 TPS | Physics, movement, state, networking | No |
| **Cognition** | Async per-agent | Perceive, plan, reflect, decide | Yes |

The simulation loop is the heart — deterministic, fixed timestep, networkable. It never waits for LLM. Cognition runs in parallel, queuing decisions. The render loop just makes it look smooth.

This is how you get Pokemon-feel movement with Generative-Agents-level autonomy in a multiplayer setting.
