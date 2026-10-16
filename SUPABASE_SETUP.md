# Super World - Supabase Setup

Super World shares the **same Supabase project** as the Sparktory monorepo. This means:
- Same `auth.users` table = **same login** across VibeTasks, Coined, and Super World
- Same `public.profiles` table = shared user identity
- Super World data lives in its own `superworld` PostgreSQL schema

## Architecture

```
Sparktory Supabase Project
├── auth.users              ← Shared authentication (email, Google, Apple)
├── public schema           ← Shared: profiles, subscriptions, push_tokens, config
├── vibetasks schema        ← VibeTasks app data
├── coined schema           ← Coined app data
├── superworld schema       ← Super World game data  ← NEW
└── (other app schemas)
```

## How Auth Works

A user who signs up on VibeTasks automatically has:
1. An `auth.users` row (managed by Supabase Auth)
2. A `public.profiles` row (created by `handle_new_user()` trigger)

When they open Super World, they log in with the **same credentials**. The game server uses their `auth.uid()` to create characters in `superworld.characters` linked to that user.

## Schema Overview (`superworld.*`)

| Table | Purpose |
|-------|---------|
| `worlds` | Game world instances (map, tick rate, settings) |
| `characters` | Player characters & NPCs (position, stats, agent state) |
| `character_memories` | Agent memory stream - SPO triples + embeddings + importance |
| `character_plans` | Hierarchical plans (day → hour → task) |
| `conversations` | Multi-turn agent conversations |
| `conversation_messages` | Individual dialog turns |
| `world_events` | Activity log (movement, combat, actions) |
| `game_sessions` | Active player connections |
| `channel_links` | Telegram/Discord account → player mapping |

## Setup Steps

### 1. Copy Environment Variables

The Supabase URL and keys are the same ones used by VibeTasks/Coined. Find them in:
- Sparktory's `.env` files, OR
- Supabase Dashboard → Settings → API

```bash
cp .env.example .env
# Fill in SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
```

### 2. Run the Migration (Local Dev)

From the **Sparktory repo root** (where `supabase/` lives):

```bash
cd /c/Dev/sparktory

# If Supabase isn't running locally yet:
supabase start

# Apply the new migration:
supabase db reset
# OR apply just the new migration:
supabase migration up
```

This creates the `superworld` schema and all tables in your local Supabase instance.

### 3. Run the Migration (Production)

From the Sparktory repo:

```bash
# Link to production project (if not already linked)
supabase link --project-ref <your-project-ref>

# Push migrations to production
supabase db push
```

### 4. Verify in Supabase Studio

Open http://localhost:54323 (local) or your Supabase Dashboard.

1. Go to **Table Editor**
2. Switch schema to `superworld` in the dropdown
3. You should see all tables: `worlds`, `characters`, `character_memories`, etc.

### 5. Install Dependencies (Super World project)

```bash
cd /c/Dev/super_world
pnpm add @supabase/supabase-js
```

## Using the Client

### Game Server (Service Role - Full Access)

The game server uses `SUPABASE_SERVICE_ROLE_KEY` to bypass RLS. This is needed because the server manages all characters, memories, and world state on behalf of players.

```typescript
import { getSupabase } from './packages/supabase/src/client';

const supabase = getSupabase(); // scoped to 'superworld' schema

// Create a world
const { data: world } = await supabase
  .from('worlds')
  .insert({ name: 'Smallville', owner_id: userId, grid_cols: 70, grid_rows: 40 })
  .select()
  .single();

// Create a character
const { data: character } = await supabase
  .from('characters')
  .insert({
    user_id: userId,
    world_id: world.id,
    name: 'Alice',
    bio: 'A curious baker who loves gossip',
    traits: ['curious', 'friendly', 'gossipy'],
    tile_x: 35,
    tile_y: 20,
  })
  .select()
  .single();

// Store a memory
await supabase.from('character_memories').insert({
  character_id: character.id,
  memory_type: 'observation',
  subject: 'Alice',
  predicate: 'saw',
  object: 'Bob entering the library',
  description: 'Alice saw Bob entering the library at 10:30am',
  importance: 0.6,
  embedding: embeddingBuffer, // Float32Array as Buffer
});

// Retrieve memories scored by importance
const { data: memories } = await supabase
  .from('character_memories')
  .select('*')
  .eq('character_id', character.id)
  .order('importance', { ascending: false })
  .limit(30);
```

### Player-Scoped Queries (RLS Enforced)

For player-facing API endpoints where you want RLS:

```typescript
import { getUserSupabase } from './packages/supabase/src/client';

// Pass the player's JWT from their auth session
const supabase = getUserSupabase(playerAccessToken);

// Player can only see their own characters (RLS enforced)
const { data: myCharacters } = await supabase
  .from('characters')
  .select('*');

// Player can only see their own sessions
const { data: mySessions } = await supabase
  .from('game_sessions')
  .select('*');
```

### Reading Shared Profile Data

```typescript
import { getPublicSupabase } from './packages/supabase/src/client';

const publicDb = getPublicSupabase();

// Get user profile (shared across all Sparktory apps)
const { data: profile } = await publicDb
  .from('profiles')
  .select('*')
  .eq('id', userId)
  .single();
```

## RLS Policy Summary

| Table | Authenticated User | Service Role |
|-------|--------------------|--------------|
| worlds | SELECT all, INSERT/UPDATE/DELETE own | Full access |
| characters | SELECT all, INSERT/UPDATE/DELETE own | Full access |
| character_memories | SELECT own characters' | Full access |
| character_plans | SELECT own characters' | Full access |
| conversations | SELECT all | Full access |
| conversation_messages | SELECT all | Full access |
| world_events | SELECT all | Full access |
| game_sessions | Own sessions only | Full access |
| channel_links | Own links only | Full access |

The game server runs with `service_role` to manage the simulation. Player clients use `anon` key + JWT for RLS-enforced reads.

## Realtime Subscriptions

These tables have `REPLICA IDENTITY FULL` enabled for Supabase Realtime:
- `characters` — live position/action updates
- `world_events` — activity feed
- `conversation_messages` — live chat

```typescript
// Subscribe to character movements in a world
supabase
  .channel('world-characters')
  .on('postgres_changes', {
    event: 'UPDATE',
    schema: 'superworld',
    table: 'characters',
    filter: `world_id=eq.${worldId}`,
  }, (payload) => {
    // Broadcast to connected Godot clients
    broadcastCharacterUpdate(payload.new);
  })
  .subscribe();
```
