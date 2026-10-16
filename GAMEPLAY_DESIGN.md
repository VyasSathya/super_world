# Super World - Gameplay Design

> The game loop, core mechanics, and how autonomous agents + base building + multiplayer tie together.

---

## The Elevator Pitch

You drop a character into a living world. Give it goals via text ("become the richest merchant in town", "build an impenetrable fortress", "befriend everyone"). Watch it figure out how. It explores, builds, fights, trades, socializes — all on its own. Jump in anytime to steer, override, or just watch. Your friends' characters are there too, doing their own thing.

**Think**: Clash of Clans base builder + Stardew Valley life sim + Stanford Generative Agents brain + Pokemon aesthetics + multiplayer + Telegram control

---

## Core Gameplay Pillars

### 1. Autonomous Life in a Shared World
Your character has a brain. It wakes up, makes plans, explores, meets other characters, forms opinions, holds grudges, makes friends. You're not playing a game — you're *raising* a character and watching it live.

### 2. Base Building (The Clash of Clans Element)
Every character has a personal plot — a grid of land they own. They autonomously build structures, arrange defenses, upgrade buildings, optimize resource production. You can direct this ("build a workshop next") or let the agent figure it out ("I want to be self-sufficient" → agent plans farm → silo → kitchen → workshop).

### 3. Text-First Control
Send a text on Telegram: "go explore the cave north of town." Your character does it. Send "focus on upgrading the walls" — it prioritizes base defense. Send nothing for 3 days — it's still alive, still doing things, still building. Check in whenever you want.

### 4. Multiplayer by Default
Every character exists in the same world. They interact, trade, fight, form alliances, betray each other. Your base is visible and visitable. NPCs and player characters share the same world — you can't tell the difference until you talk to one.

---

## The Gameplay Loop

### Macro Loop (Days/Weeks)
```
Set Character Goals
    ↓
Agent Plans Strategy → Build Base → Explore World → Trade/Fight → Gain Resources
    ↓                                                                    ↓
Check In (text/app) ←──── Agent Reflects, Adapts, Grows ←──── Level Up
    ↓
Adjust Goals / New Instructions
```

### Micro Loop (Per Agent Cognition Cycle)
```
Wake Up → Review Plans → Check Base Status → Decide Priority
    ↓
Priority = BUILD?  → Walk to plot → Place/upgrade building → Wait → Next
Priority = EXPLORE? → Pick destination → Navigate → Encounter events → Return
Priority = SOCIAL?  → Find other character → Initiate conversation → Trade? Fight? Befriend?
Priority = GATHER?  → Go to resource node → Collect → Return to base → Store
Priority = DEFEND?  → Patrol base → Repair walls → Set traps → Monitor threats
    ↓
Evening → Return home → Eat (if food) → Reflect on day → Sleep → Repeat
```

---

## Base Building System

### The Plot
Each character claims a plot of land in the world — a grid within the larger world map. Plots are:
- **16x16 to 32x32 tiles** (expandable through upgrades)
- Positioned in the shared world (neighbors see your base)
- Persistent — buildings remain while you're offline

### Building Categories

| Category | Examples | Purpose |
|----------|---------|---------|
| **Resource Production** | Farm, Mine, Lumberyard, Well | Passive resource generation |
| **Storage** | Silo, Warehouse, Vault, Chest | Hold resources and items |
| **Crafting** | Workshop, Kitchen, Forge, Lab | Transform raw materials into goods |
| **Defense** | Wall, Tower, Gate, Trap, Moat | Protect from raids/monsters |
| **Living** | House, Bed, Table, Firepit | Agent comfort/morale, rest recovery |
| **Social** | Market Stall, Tavern, Notice Board | Enable trade, attract visitors |
| **Expansion** | Road, Bridge, Clearing, Foundation | Unlock more buildable tiles |

### Building Mechanics

**Construction**:
- Buildings cost resources (wood, stone, metal, food, gold)
- Construction takes real time (minutes to hours, not days)
- Agent physically walks to the site and "works" on it (visible to other players)
- Higher-level buildings require prerequisite buildings (tech tree)

**Upgrades**:
- Each building has 3-5 levels
- Higher levels = more output, more storage, better defense
- Agent decides upgrade priority based on its goals and reflections

**Placement**:
- Agent autonomously places buildings based on strategy
- "I keep getting raided from the south" (reflection) → agent builds walls on south side
- Player can override: "move the farm to the east corner"
- Adjacency bonuses (workshop near forge = faster crafting)

### How Autonomy Drives Base Building

The agent brain treats base building as a **planning domain**. The cognition loop handles it like any other activity:

```
PERCEIVE: "My food storage is almost empty. Farm is level 1."
RETRIEVE: "Last time I ran out of food, I couldn't heal and lost a fight."
PLAN: "Upgrade farm to level 2 (cost: 50 wood, 30 stone). Then build a silo."
REFLECT: "I should prioritize food production over defense right now."
EXECUTE: Gather 50 wood → Gather 30 stone → Walk to farm → Upgrade
```

The agent's **personality and memories** influence building style:
- Aggressive agent → heavy defenses, barracks, traps
- Social agent → market stall, tavern, nice decorations
- Scholarly agent → library, lab, observatory
- Paranoid agent (got raided before) → walls everywhere, hidden vault

### Resource System

**Primary Resources** (gathered from world):
| Resource | Source | Used For |
|----------|--------|----------|
| Wood | Trees, forests | Buildings, tools, fuel |
| Stone | Quarries, caves | Buildings, walls, foundations |
| Metal | Mines, deposits | Weapons, advanced buildings |
| Food | Farms, foraging, fishing | Agent sustenance, morale, trade |
| Gold | Trading, quests, treasure | Everything (universal currency) |

**Derived Resources** (crafted from primary):
| Resource | Recipe | Used For |
|----------|--------|----------|
| Planks | Wood → Workshop | Better buildings |
| Bricks | Stone + Fire → Forge | Fortifications |
| Tools | Metal + Wood → Forge | Faster gathering |
| Meals | Food → Kitchen | Better morale, healing |
| Potions | Herbs + Water → Lab | Buffs, healing |

**Resource Flow**:
```
World Nodes (trees, rocks, mines)
    ↓ Agent gathers
Raw Materials (wood, stone, metal)
    ↓ Agent crafts
Refined Goods (planks, bricks, tools)
    ↓ Agent builds / trades
Buildings / Items / Trade Goods
    ↓
Base Power + Character Progression
```

---

## World Design

### The Shared Map

One persistent world map. All characters (player and NPC) coexist.

**Zones**:
| Zone | Risk | Resources | Content |
|------|------|-----------|---------|
| **Town Center** | None | Shops, services | Safe trading, socializing, quests |
| **Residential** | Low | Player plots | Base building, neighbors |
| **Farmland** | Low | Food, herbs | Peaceful gathering |
| **Forest** | Medium | Wood, wildlife | Exploration, encounters |
| **Mountains** | Medium | Stone, metal | Mining, caves |
| **Wilderness** | High | Rare resources, treasure | Combat, dungeons, boss events |
| **Ruins** | High | Ancient tech, artifacts | Puzzles, lore, powerful loot |

### World Events (Dynamic)

The world isn't static. Events happen whether players are watching or not:

- **Monster waves**: Creatures attack from the wilderness. Agents near the edge defend (or flee).
- **Seasonal changes**: Winter reduces farm output, summer brings festivals.
- **Trade caravans**: NPC merchants pass through — good prices for rare goods.
- **Disasters**: Storms damage buildings, fires spread, floods block paths.
- **Discovery events**: "A new cave has been discovered north of the mountain."
- **Political events**: NPC factions shift allegiances, new laws affect trade.

Agents perceive these events, form memories, and react. A character that survived a monster wave will **remember** and prepare defenses next time.

---

## Social Systems

### Character Interactions

Characters (player and NPC) interact naturally:

**Conversation**: Agent brain generates contextual dialog. Characters who share history have richer conversations. "Hey, remember when we explored that cave together?"

**Trading**: Agent-to-agent trading. "I have extra wood, you have stone — let's trade." The agent evaluates trades based on its needs and memories. A character that got scammed will be cautious.

**Alliances**: Characters can form groups. Shared defense, resource pooling, coordinated exploration. Agent brain handles alliance politics: "Should I ally with the merchant guild or the warrior band?"

**Rivalry/Conflict**: Characters develop grudges, compete for resources, raid each other's bases. Not just random — driven by memory and reflection. "That character stole resources from my neighbor. I don't trust them."

**Reputation**: Every interaction affects reputation scores. High reputation = better trade offers, more willing allies. Low reputation = distrust, higher prices, potential attacks.

### Raiding (PvP/PvE)

**Base Raids**:
- Characters can attempt to raid another character's base when the owner is away
- Defenders (traps, walls, allied NPCs) fight back
- Successful raid = steal some resources
- Both sides form memories: the raider remembers easy targets, the victim builds better defenses
- Agent autonomy determines raid frequency — aggressive characters raid more

**Monster Raids**:
- Periodic monster attacks on bases near wilderness
- Agent prepares defenses, fights, or flees based on personality
- Damage to buildings requires repair (resource cost + time)

---

## Progression System

### Character Growth

| System | How It Works |
|--------|-------------|
| **Skills** | Get better at what you do. Chop trees → woodcutting skill ↑. Cook meals → cooking skill ↑. Higher skill = faster, more efficient, unlock recipes. |
| **Level** | Composite of all skill levels. Unlocks bigger plots, better buildings, new zones. |
| **Reputation** | Social standing. Affects trade prices, NPC willingness, alliance options. |
| **Memory Depth** | More experiences = richer context = smarter decisions. A veteran character makes better plans. |
| **Base Power** | Total value of base. Defensive strength + production output. Visible as a score. |

### The "Leave and Come Back" Experience

This is the killer feature. You:

1. Set your character's goals via text
2. Go to work / sleep / live your life
3. Come back hours or days later
4. Your character has been busy:
   - Built 3 new buildings
   - Made a friend (and an enemy)
   - Discovered a new area
   - Got raided, rebuilt defenses
   - Reached level 12
   - Has a story to tell

You get a **summary log**: "While you were away, [character name] did the following..." with highlights of interesting events, decisions made, relationships formed.

This is what people begged for in the AI Town reactions: "I just want to watch an AI world run itself" + "give me a reason to care about it."

---

## Autonomy Dial (Per Character)

The player controls how much the agent does on its own:

| Level | Agent Behavior | Player Involvement |
|-------|---------------|-------------------|
| **FULL_AUTO** | Makes all decisions. Builds, explores, socializes, fights. | Spectator mode. Watch the story unfold. |
| **GUIDED** | Follows high-level goals. Figures out the "how." | Set goals: "become powerful", "make friends", "explore everything" |
| **DIRECTED** | Waits for instructions. Fills in details. | Give specific tasks: "build a wall here", "go trade with Bob" |
| **MANUAL** | Does exactly and only what you say. | Full control via text commands |

Default: **GUIDED**. This is where the magic happens. You say "I want the best base in the server" and the agent plans, gathers, builds, defends, trades, and reflects its way there.

---

## How It All Connects (Architecture Integration)

### Agent Brain + Base Building

The existing cognition pipeline from SMALLVILLE_IMPLEMENTATION.md handles base building naturally:

```
PERCEIVE:  See base state (buildings, resources, damage, neighbors)
RETRIEVE:  What happened last time? What worked? What failed?
PLAN:      Prioritize: build → gather → craft → upgrade → defend
REFLECT:   "My base is efficient at food but weak on defense"
EXECUTE:   Walk to site, perform build action, update world state
```

New memory types added:
- **BaseMemory**: "Built wall at position (5,3), cost 20 stone" — never decays fast
- **RaidMemory**: "Got raided by CharacterX, lost 50 gold" — high importance, influences defense planning
- **EconomicMemory**: "Stone prices were low at the market today" — influences trade decisions

### Server-Side Implementation

Base building lives in `packages/world-engine/`:

```
world-engine/src/
  ├── base/
  │   ├── plot.ts              # Plot grid, ownership, boundaries
  │   ├── building.ts          # Building types, levels, costs, timers
  │   ├── construction.ts      # Build/upgrade state machine
  │   ├── defense.ts           # Defense scoring, raid resolution
  │   ├── production.ts        # Passive resource generation per tick
  │   └── adjacency.ts         # Adjacency bonus calculations
  ├── economy/
  │   ├── resources.ts         # Resource types, storage limits
  │   ├── crafting.ts          # Recipes, crafting system
  │   ├── trading.ts           # Agent-to-agent trade resolution
  │   └── market.ts            # NPC market prices, supply/demand
```

### Simulation Loop Integration

Per tick (20 TPS), the simulation loop processes base systems:

```
Simulation Tick:
  1. Process player commands (from input queue)
  2. Apply physics/movement (pathfinding steps)
  3. Check spatial triggers (co-location, events)
  4. Apply pending AI decisions (from cognition)
  5. Update construction timers                    ← NEW
  6. Process passive resource production            ← NEW
  7. Check raid conditions                         ← NEW
  8. Update world state
  9. Broadcast state delta to network
```

Steps 5-7 are lightweight per-tick operations:
- Construction: decrement timer, if 0 → mark building complete
- Production: every N ticks, add resources to storage (if not full)
- Raids: check if any agent is attempting raid → resolve combat math

### Godot Client Rendering

The client renders bases as sub-maps within the world:

```
client/scenes/base/
  ├── plot_view.tscn           # Render a character's plot
  ├── plot_view.gd             # Handle building placement visuals
  ├── building_sprite.tscn     # Individual building rendering
  ├── construction_fx.tscn     # Hammering animation, dust particles
  └── raid_fx.tscn             # Attack effects, damage numbers
```

When viewing someone's base:
- Camera zooms to plot
- Buildings rendered from server state
- Construction in progress shows scaffolding + character working
- Resource counters in HUD
- Visiting characters visible and interactive

---

## Monetization Hooks (Future)

Not implementing now, but the design naturally supports:

- **Character Slots**: Free players get 1 character, premium gets 3+
- **Cosmetics**: Skins, building styles, decoration packs (purely visual)
- **Plot Expansion**: Bigger plots (but all players can expand via gameplay)
- **Speed-Ups**: Reduce construction time (controversial, think carefully)
- **Spectator Premium**: Watch any character's story, not just your own

---

## What Makes This Different

| Feature | AI Town | Stardew | Clash of Clans | Super World |
|---------|---------|---------|----------------|-------------|
| Autonomous agents | Yes | No | No | **Yes** |
| Base building | No | Farm/house | **Full base** | **Full base** |
| Multiplayer | View only | Co-op only | Async PvP | **Real-time shared world** |
| Text control | No | No | No | **Yes (Telegram/Discord)** |
| Memory/personality | Yes | No | No | **Yes** |
| Play while AFK | No | No | Partially | **Fully** |
| Agent learns from experience | Yes | No | No | **Yes** |
| Emergent stories | Yes | No | No | **Yes** |
| Cross-platform | Web only | PC/Mobile | Mobile | **Web + iOS + Android + Desktop** |

---

## Summary: The Three Hooks

1. **"It's alive without me"** — Your character lives its life. Come back to surprises.
2. **"My base is mine"** — Tangible, visible progress. Defense, production, aesthetics.
3. **"The stories write themselves"** — Emergent drama from agent interactions, memories, and conflicting goals.

This is the game nobody has made: a base builder where the builder has a brain.
