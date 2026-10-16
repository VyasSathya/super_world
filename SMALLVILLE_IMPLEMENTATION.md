# Smallville Implementation Reference

> Source-level implementation guide mined from the Smallville codebase (Java reimplementation of Stanford's Generative Agents).
> Use this to build the Super World agent brain, memory system, and cognition pipeline.

---

## How To Read This Document

This is an **implementation blueprint**, not a summary. Every section contains:
- The exact pattern/algorithm used
- Pseudo-code or actual code extracted from the source
- Configuration values and tuning knobs
- What to steal vs. what to change for Super World

Source root: `references/smallville/smallville/src/main/java/io/github/nickm980/smallville/`

---

## 1. Agent Update Pipeline (Chain of Responsibility)

The entire agent cognition cycle runs as a chain of 5 handlers. Each handler receives shared mutable state (`UpdateInfo`) and can pass data to the next handler or short-circuit.

### Chain Construction & Execution

```
UpdateMemoryWeights → UpdatePlans → UpdateCurrentActivity → UpdateConversation → UpdateReflection
```

Source: `update/UpdateService.java`

```java
public void updateAgent(Agent agent) {
    Location oldLocation = agent.getLocation();

    AgentUpdate update = new UpdateMemoryWeights()
        .setNext(new UpdatePlans())
        .setNext(new UpdateCurrentActivity())
        .setNext(new UpdateConversation())
        .setNext(new UpdateReflection());

    update.start(chatService, world, agent, new UpdateInfo());
    events.postEvent(new AgentUpdateEvent(agent, oldLocation, agent.getLocation()));
}
```

### Base Class Pattern

Source: `update/AgentUpdate.java`

```java
public abstract class AgentUpdate {
    private AgentUpdate handler;  // next in chain

    public AgentUpdate setNext(AgentUpdate handler) {
        this.handler = handler;
        this.handler.parent = this;
        return handler;  // enables chaining
    }

    // Subclasses implement this
    abstract boolean update(Prompts converter, World world, Agent agent, UpdateInfo info);

    // Call from update() to continue chain
    protected boolean next(Prompts converter, World world, Agent agent, UpdateInfo info) {
        if (handler != null) {
            return handler.update(converter, world, agent, info);
        }
        return true;
    }

    // start() walks to root node, then calls update()
    public void start(Prompts converter, World world, Agent agent, UpdateInfo info) {
        AgentUpdate root = this;
        while (root.parent != null) root = root.parent;
        root.update(converter, world, agent, info);
    }
}
```

### Shared State Container

Source: `update/UpdateInfo.java`

```java
public class UpdateInfo {
    private String observation;              // what triggered this update
    private boolean shouldUpdateConversation; // set by UpdatePlans
    private boolean plansUpdated;            // set by UpdatePlans
}
```

### For Super World

- Port this as a TypeScript pipeline with async handlers
- Each handler returns `Promise<void>` and calls `next()`
- Add a `PERCEIVE` step at the front (Smallville skips this — perception is external)
- The reactive path (see Section 9) skips expensive steps — use this for player commands

---

## 2. Memory System

### Memory Type Hierarchy

Source: `memory/`

```
Memory (abstract base)
├── Characteristic  — personality traits, fixed recency (0.5)
├── Observation     — witnessed events, exponential decay over time
├── Plan            — future actions (SHORT_TERM / LONG_TERM), exponential decay
└── Reflection      — synthesized insights, fixed recency (1.0, never fades)
```

### Base Memory Fields

Source: `memory/Memory.java`

```java
public abstract class Memory {
    String description;   // natural language text
    int weight;           // importance score (1-10), set by LLM
    boolean isWeighted;   // false until scored by UpdateMemoryWeights

    abstract double getRecency();  // 0.0 (forgotten) to 1.0 (fresh)

    double getImportance() {
        return SmallvilleMath.normalize(weight, 10, 0);  // normalize to 0-1
    }

    double getRelevancy(String query) {
        return SmallvilleMath.calculateSentenceSimilarity(description, query);
    }
}
```

### Recency By Type

| Type | getRecency() | Rationale |
|------|-------------|-----------|
| Characteristic | `return 0.5` | Always moderately relevant |
| Observation | Exponential decay from creation time | Recent events matter more |
| Plan | Exponential decay toward planned time | Upcoming plans matter more |
| Reflection | `return 1.0` | Insights never fade |

### Exponential Decay Function

Source: `math/SmallvilleMath.java`

```java
public static double decay(double original, double changeInTime) {
    return original * Math.pow(1 - 0.99, changeInTime);
    // = original * Math.pow(0.01, changeInTime)
}
```

Decay is aggressive. With `changeInTime` in seconds of simulation time:
- t=0: 100% retained
- t=1: 1% retained
- t=2: 0.01% retained

This means only very recent observations survive unless they have high importance. In practice, `changeInTime` is normalized against simulation duration, so the decay curve stretches across the session.

### Observation Recency (Full Formula)

Source: `memory/Observation.java`

```java
public double getRecency() {
    var a = ChronoUnit.SECONDS.between(time, SimulationTime.startedAt());
    var b = ChronoUnit.SECONDS.between(now, time);
    var timeSinceStart = ChronoUnit.SECONDS.between(now, SimulationTime.startedAt());
    return SmallvilleMath.normalize(SmallvilleMath.decay(a, b), timeSinceStart, 0);
}
```

Translation:
1. `a` = seconds from sim start to when memory was created
2. `b` = seconds from now to when memory was created (how old it is)
3. `decay(a, b)` = exponential decay of original value over elapsed time
4. Normalize result to [0, 1] range relative to total sim duration

### Memory Retrieval (Scoring)

Source: `memory/MemoryStream.java`

```java
// Equal weights (differs from Stanford's 0.5 / 2 / 3)
score = 1 * recency + 1 * importance + 1 * relevance

// Returns top 3 memories above minimum importance threshold
public List<Memory> getRelevantMemories(String query, int minImportance) {
    return memories.stream()
        .filter(m -> m.getImportance() >= minImportance)
        .sorted((a, b) -> Double.compare(b.score(query), a.score(query)))
        .limit(3)
        .collect(Collectors.toList());
}
```

### Other MemoryStream Methods

```java
getUnweightedMemories()    // memories where isWeighted == false
getRecentMemories()        // memories where recency > 0.4 AND not plans
getObservations()          // only Observation type
getCharacteristics()       // only Characteristic type
getPlans(PlanType)         // only Plan type, filtered by SHORT/LONG
sumRecency()               // sum of importance for recent memories (triggers reflection)
prunePlans(PlanType)       // remove all plans of a type (before regenerating)
```

### For Super World

- Port memory types as TypeScript classes/interfaces
- Replace BERT with Transformers.js or ONNX for local embeddings
- Consider tuning the equal weights — Stanford's 0.5/2/3 biases toward importance, which may produce better behavior
- The decay rate (0.99) is a critical tuning knob — lower values = longer memory retention
- Top 3 retrieval limit is conservative; experiment with 5-10 for richer context
- Add a `PlayerInstruction` memory type (fixed recency = 0.9, high priority)

---

## 3. Embeddings & Semantic Similarity

Source: `math/SmallvilleMath.java`

### BERT Model

Model: `com/robrua/nlp/easy-bert/bert-cased-L-12-H-768-A-12`

Local inference, zero API cost per query.

### Similarity Calculation

```java
public static double calculateSentenceSimilarity(String a, String b) {
    float[][] sequenceA = getTextEmbedding(a);  // token-level embeddings
    float[][] sequenceB = getTextEmbedding(b);

    float[] embeddingA = getWeightedAverage(sequenceA);  // position-weighted average
    float[] embeddingB = getWeightedAverage(sequenceB);

    return cosineSimilarity(embeddingA, embeddingB);
}
```

### Weighted Average

Earlier tokens in the sentence get more weight:

```java
float[] getWeightedAverage(float[][] tokenEmbeddings) {
    // weight[i] = 1.0 - (i / length)
    // First token: weight 1.0, last token: weight ~0.0
    // Average across all tokens with these weights
}
```

### Cosine Similarity

```java
double cosineSimilarity(float[] a, float[] b) {
    double dotProduct = 0, normA = 0, normB = 0;
    for (int i = 0; i < a.length; i++) {
        dotProduct += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
    // Returns value in ~[0.8, 1.0] range for typical text
}
```

### For Super World

- Use Transformers.js with `all-MiniLM-L6-v2` or similar — smaller, faster, good quality
- Store embeddings as Float32Array BLOBs in SQLite
- Pre-compute embeddings on memory creation, not on retrieval
- Cache embedding results to avoid recomputing for the same text

---

## 4. Importance Scoring (UpdateMemoryWeights)

Source: `update/UpdateMemoryWeights.java`

### Process

1. Collect all memories where `isWeighted == false`
2. Send batch to LLM with importance rating prompt
3. Parse response as integer array
4. Assign scores to memories

### Prompt Template

```
On the scale of 1 to 10, where 1 is purely mundane
(e.g., brushing teeth, making bed) and 10 is extremely poignant
(e.g., a break up, college acceptance), rate the likely poignancy
of the following pieces of memory.
Always answer with only a list of numbers.

Memories: {{#memories.unranked}}{{description}}; {{/memories.unranked}}
```

### Expected Response

```
[1, 2, 6]
```

or

```
1, 2, 6
```

### Configuration

- **Temperature: 0.1** (near-deterministic for consistency)
- Parsed by stripping brackets, splitting on commas, parseInt each

### For Super World

- Batch multiple agents' memories into one LLM call where possible
- Consider a local classifier for mundane/significant binary split before LLM scoring
- Cache importance for common observations ("walked to X" is always 1-2)

---

## 5. Plan Generation (UpdatePlans)

Source: `update/UpdatePlans.java`, `prompts/ChatService.java`

### Decision Flow

```
Has observation? ──yes──► Ask LLM: "Should agent change plans?"
      │                         │
      no                   ┌────┴────┐
      │                   yes        no
      ▼                    │         │
Has plans? ──no──►    Prune all     Skip
      │               plans and      │
     yes              regenerate     │
      │                    │         │
      ▼                    ▼         ▼
   Skip              Generate    Continue
                     new plans   chain
```

### Reaction Check Prompt

```
{{world.description}}
{{agent.summary}}
Plans: {{#agent.plans}}{{description}}; {{/agent.plans}}
Relevant Memories: {{#memories.relevant}}{{description}}; {{/memories.relevant}}

List the reasons and say yes or no whether or not {{agent.name}}
would change their plans given the observation.
```

Response also checked for conversation flag:
```java
shouldUpdatePlans = reaction.getAnswer().contains("yes");
shouldUpdateConversation = reaction.getConversation().contains("yes");
```

### Long-Term Plan Prompt (Daily Schedule)

Temperature: **0.6**

```
{{world.description}}
{{agent.summary}}
Relevant Memories: {{#memories.relevant}}{{description}}; {{/memories.relevant}}
Observation ({{date.time}}): {{observation}}

* Only use the available locations
* Include the time {{agent.name}} wakes up and falls asleep

Example: 8:00 am at the Oak Hill College Dorm: Klaus Mueller's room: bed, wake up and get ready for school;
Today is Wednesday February 13. Here is {{agent.name}}'s plan today in broad strokes:
```

### Expected Long-Term Output

```
8:00 am at Red House: Kitchen: Stove, cook breakfast
9:00 am at Red House: Bedroom: Desk, work on research
12:00 pm at Park: Bench, eat lunch and relax
5:00 pm at Red House: Kitchen, prepare dinner
10:00 pm at Red House: Bedroom: Bed, go to sleep
```

### Short-Term Plan Prompt (Hourly)

Temperature: **0.7**

```
{{world.description}}
{{agent.summary}}
Daily Requirement: {{#agent.plans}}{{description}};{{/agent.plans}}
Relevant Memories: {{#memories.relevant}}{{description}}; {{/memories.relevant}}
Observation: {{observation}}

* Give a duration for every plan

Break down {{agent.name}}'s plan for the next hour starting at the current time.
The current time is {{date.time}}
```

### Expected Short-Term Output

```
2:00 pm at Park: Bench, read a book for 30 minutes
2:30 pm at Park: Path, take a walk for 20 minutes
3:00 pm at Park: Fountain, sit and relax for 15 minutes
```

### Plan Storage

Plans stored as `Plan` memories in the MemoryStream. On regeneration, old plans are pruned first:

```java
agent.getMemoryStream().prunePlans(PlanType.LONG_TERM);
agent.getMemoryStream().prunePlans(PlanType.SHORT_TERM);
updatePlans(converter, agent, PlanType.LONG_TERM);
updatePlans(converter, agent, PlanType.SHORT_TERM);
```

### For Super World

- Add a third tier: `IMMEDIATE` plans for player commands ("go buy bread right now")
- Player instructions should force a plan update (bypass the "should I change plans?" check)
- Parse plans into structured objects with `{ time, location, action, duration }` for the simulation loop
- Consider streaming plan generation for faster perceived response

---

## 6. Current Activity Selection (UpdateCurrentActivity)

Source: `update/UpdateCurrentActivity.java`

### Prompt

Temperature: **0.5**

```
{{world.description}}
Schedule: {{#agent.shortPlans}}{{description}}; {{/agent.shortPlans}}

* The location should always include a leaf location or object chosen from the available locations

What is your activity at {{date.time}}?

For example:
Activity: swimming laps in the pool
Location: Gym: Swimming Pool
Emoji: 🏊
```

### Expected Response (Key:Value format, not JSON)

```
Activity: cooking breakfast
Location: Red House: Kitchen: Stove
Emoji: 🍳
```

### Response Parsing

Source: `Util.java`

```java
public static Map<String, String> parseCson(String input) {
    HashMap<String, String> result = new HashMap<>();
    for (String line : input.split("\n")) {
        if (line.contains(":")) {
            String[] values = line.split(":", 2);
            result.put(values[0].trim().toLowerCase(), values[1].trim());
        }
    }
    return result;
}
```

**Important:** This splits on the FIRST colon only (`, 2` limit). Location values containing colons (like `Red House: Kitchen`) work because only the first colon splits key from value.

**Bug/Limitation:** The `Location` key's value will include the full colon-delimited path, but the parser splits on the first colon of the LINE, so `Location: Red House: Kitchen` parses as key=`Location`, value=`Red House: Kitchen`. This works correctly.

### State Updates After Parsing

```java
CurrentActivity activity = service.getCurrentActivity(agent);
agent.setCurrentActivity(activity.getActivity());
agent.setCurrentEmoji(activity.getEmoji());
agent.setLocation(world.getLocation(activity.getLocation()).orElseThrow());

// Record as observation (converted to past tense via NLP)
agent.getMemoryStream().add(new Observation(activity.getLastActivity()));
```

### NLP Tense Conversion

Stanford CoreNLP converts activity to past tense for memory storage:
- "cooking breakfast" → "cooked breakfast"
- "walking to the park" → "walked to the park"

### For Super World

- The Key:Value parsing is more reliable than asking LLM for JSON
- Add `Duration` field to know when to re-evaluate
- The past-tense conversion is a nice touch — memories read naturally in past tense
- For Super World, also output a `target_tile` or `destination` for pathfinding

---

## 7. Conversation System (UpdateConversation)

Source: `update/UpdateConversation.java`, `prompts/ChatService.java`

### Trigger

Only fires if `UpdatePlans` set `info.shouldUpdateConversation = true`.

### Process

1. Extract other agent's name from observation via NLP:
   ```java
   String subject = TOKENIZER.extractLastOccurenceOfName(observation);
   ```
2. If no subject found or subject is self → skip
3. Look up other agent in world
4. Generate conversation

### Conversation Prompt

Temperature: **0.7**

```
{{agent.summary}}
{{other.summary}}

Create a fake conversation between {{agent.name}} and {{other.name}}
Topic: {{observation}}

For example, a conversation between people named A and B would look like this

A: Hello, how are you today?
B: I am good, and you?
```

### Expected Output

```
John: Hello Mary, nice to see you at the park!
Mary: Hi John! I was just taking a walk. How are you?
John: I'm doing well. Would you like to grab coffee?
Mary: That sounds wonderful, let's go!
```

### Parsing

```java
String[] lines = response.split("\\r?\\n");
List<Dialog> dialogs = new ArrayList<>();
for (String line : lines) {
    String[] parts = line.split(":\\s+", 2);
    if (parts.length == 2) {
        dialogs.add(new Dialog(parts[0].trim(), parts[1].trim()));
    }
}
```

### Memory Integration

Each dialog line becomes an Observation for BOTH agents:

```java
for (Dialog dialog : conversation.getDialog()) {
    Observation obs = new Observation(dialog.getName() + " said: " + dialog.getMessage());
    agent.getMemoryStream().add(obs);
    other.getMemoryStream().add(obs);
}

world.create(conversation);  // store globally
```

### Data Model

```java
public class Conversation {
    List<Dialog> messages;
    String agent;   // initiator
    String other;   // responder
}

public class Dialog {
    String name;     // speaker
    String message;  // what they said
}
```

### For Super World

- Conversations should be async — don't block both agents while generating
- Player-involved conversations need real-time interleaving (player types a response mid-conversation)
- Add conversation cooldown (Stanford uses 800 steps between same pair)
- Store conversation as a single memory reference, not individual lines, to avoid memory bloat
- Speech bubbles in Godot should render line-by-line with delays for immersion

---

## 8. Reflection System (UpdateReflection)

Source: `update/UpdateReflection.java`, `prompts/ChatService.java`

### Trigger Condition

```java
int cutoff = SmallvilleConfig.getConfig().getReflectionCutoff();  // default: 50

if (agent.getMemoryStream().sumRecency() > cutoff) {
    // trigger reflection
}
```

`sumRecency()` = sum of importance weights for all memories where `recency > 0.4`.

With default cutoff of 50 and importance scores of 1-10, reflection triggers after roughly 5-10 significant observations accumulate.

### Two-Step LLM Process

#### Step 1: Generate Focal Questions

Temperature: **0.1**

```
{{#agent.recentMemories}}
- {{description}}
{{/agent.recentMemories}}

Given only the information above, what are 3 most salient
high-level questions we can answer about the subjects in the statements?
```

Example output:
```
1. What motivates John's daily routine choices?
2. How does John's relationship with Mary influence his plans?
3. What are John's long-term career aspirations?
```

The LAST question is selected as the focal point:
```java
String[] lines = query.split("\n");
query = lines[lines.length - 1].substring(2);  // strip "3. " prefix
```

#### Step 2: Synthesize Insight

Temperature: **0.8** (high creativity)

1. Use focal question to retrieve relevant memories:
   ```java
   Set<Memory> filter = new HashSet<>();
   filter.addAll(agent.getMemoryStream().getRelevantMemories(query));
   ```

2. Format as numbered statements and send to LLM:
   ```
   Statements about {{agent.name}}
   1. John cooked breakfast at 8am
   2. John mentioned wanting a promotion
   3. John stayed late at work yesterday
   ...

   What single high-level insight can you infer from
   the above statements? (example format: insight (because of 1, 5, 3))
   ```

3. Parse insight text (strip prefixes/colons)

### Storage

Created as `Reflection` memory:
- `recency` = 1.0 (permanent, never decays)
- `description` = the synthesized insight
- Stored in MemoryStream, retrievable by future queries

Example reflection: "John is highly career-driven and willing to sacrifice personal time for professional advancement."

### For Super World

- `reflectionCutoff = 50` is the main tuning knob — lower = more frequent reflections
- Consider reflections about the PLAYER ("My owner seems to want me to focus on cooking")
- Reflections could influence autonomy behavior — "I've noticed the market has good deals in the morning" → agent starts going to market early on its own
- Run reflections in the SLOW tier of the cognition loop (every 30s-5min)

---

## 9. Reactive Update Path (Urgent Events)

Source: `update/UpdateService.java`

Separate from the full pipeline. Triggered by `POST /memories` with `reactable=true`.

### Shortened Pipeline

```java
public void react(Agent agent, String observation) {
    UpdateInfo info = new UpdateInfo();
    info.setObservation(observation);

    // Skip memory weighting and reflection
    AgentUpdate update = new UpdatePlans()
        .setNext(new UpdateConversation());
    update.start(chatService, world, agent, info);

    if (info.isPlansUpdated()) {
        // Only update activity if plans changed
        new UpdateCurrentActivity().start(chatService, world, agent, info);
    }
}
```

### What's Skipped

| Step | Full Update | Reactive |
|------|:-----------:|:--------:|
| UpdateMemoryWeights | yes | **no** |
| UpdatePlans | yes | yes |
| UpdateCurrentActivity | yes | **conditional** |
| UpdateConversation | yes | yes |
| UpdateReflection | yes | **no** |

### For Super World

- Use the reactive path for player commands — skip expensive memory scoring and reflection
- Also use it for urgent world events (combat, weather, NPC interaction)
- Full pipeline runs on the SLOW cognition schedule; reactive path runs MEDIUM

---

## 10. Prompt Template System

Source: `prompts/TemplateEngine.java`, `resources/prompts.yaml`

### Engine

Uses **Mustache** templating:

```java
MustacheFactory mf = new DefaultMustacheFactory();
Mustache mustache = mf.compile(new StringReader(template), template);
StringWriter writer = new StringWriter();
mustache.execute(writer, data);
return writer.toString().replaceAll("&#10;", "\n").trim();
```

### Syntax

```
Simple variable:  {{agent.name}}
List iteration:   {{#agent.plans}}{{description}}; {{/agent.plans}}
Conditional:      {{#agent.traits}}Traits: {{agent.traits}}{{/agent.traits}}
```

### Template File Organization

Source: `resources/prompts.yaml`

```yaml
reactions:
  conversation: "..."   # Generate conversation
  say: "..."            # Single response
  reaction: "..."       # Should agent react?

world:
  objectStates: "..."   # What changed in the world?

plans:
  shortTerm: "..."      # Next hour
  longTerm: "..."       # Rest of day
  current: "..."        # Right now (activity + location + emoji)

agent:
  summary: "..."        # Agent self-description
  askQuestion: "..."    # Answer a question in character
  characteristics: "..."# Generate traits
  reflectionQuestion: "..."  # Generate focal questions
  reflectionResult: "..."    # Synthesize insight

misc:
  rankMemories: "..."   # Rate importance 1-10
  combineSentences: "..." # Merge short sentences
  debug: "..."          # Debug prompt
```

### Prompt Data Injection (PromptBuilder)

Source: `prompts/PromptBuilder.java`

```java
new PromptBuilder()
    .withAgent(agent)        // name, summary, memories, characteristics, plans
    .withLocations(locations) // available location list
    .withObservation(obs)     // current observation text
    .withWorld(world)         // other agents' activities, world description
    .setPrompt(template)      // mustache template string
    .build()                  // returns PromptRequest with system + user message
```

### Agent Summary Construction

Source: `prompts/ChatService.java`

```
Name: {{agent.name}}
Innate traits: {{agent.characteristics}}
Learned traits: [from LLM based on memories]
Current time: {{date.time}}
Summary of relevant context: [top 3 relevant memories]
```

Temperature for traits: **0.5**

### For Super World

- Port to a TypeScript template engine (Handlebars, Mustache.js, or simple string replacement)
- Store templates as YAML files in `apps/assets/prompts/`
- Add Super World-specific variables: `{{player.lastInstruction}}`, `{{agent.autonomyLevel}}`, `{{agent.gameStats}}`
- Keep templates as external files, not embedded in code — critical for rapid iteration

---

## 11. LLM Integration Details

Source: `llm/ChatGPT.java`

### Request Format

```json
{
  "model": "gpt-3.5-turbo",
  "messages": [
    { "role": "system", "content": "<agent summary>" },
    { "role": "user", "content": "<prompt from template>" }
  ],
  "temperature": 0.6,
  "max_tokens": 2000
}
```

### Temperature Strategy

| Temperature | Purpose | Rationale |
|:-----------:|---------|-----------|
| 0.1 | Memory ranking, focal questions | Near-deterministic, consistent scoring |
| 0.2 | Reaction decisions ("should I react?") | Consistent yes/no |
| 0.3 | Object state changes | Predictable world updates |
| 0.5 | Current activity, personality traits | Moderate variety |
| 0.6 | Long-term plans | Some creativity in scheduling |
| 0.7 | Short-term plans, conversations | Natural variation |
| 0.8 | Reflection insights | Maximum creative synthesis |

### Error Handling

```java
int maxRetries = SmallvilleConfig.getConfig().getMaxRetries();  // default: 2
for (int attempt = 0; attempt < maxRetries; attempt++) {
    try {
        // send request
        // parse response.choices[0].message.content
        return content;
    } catch (Exception e) {
        Thread.sleep(2000);  // wait 2 seconds before retry
    }
}
```

### Response Extraction

```java
JSONObject json = new JSONObject(responseBody);
JSONArray choices = json.getJSONArray("choices");
String content = choices.getJSONObject(0)
    .getJSONObject("message")
    .getString("content");
```

### For Super World

- Replace with Anthropic Claude API (primary) + OpenAI fallback
- Use Claude's system prompt for agent personality (persistent across calls)
- Implement token budget tracking per agent per tick
- Add response caching — same observation + same agent state = same decision
- Consider Claude's extended thinking for reflection steps (higher quality insights)

---

## 12. World State & Spatial System

Source: `entities/Location.java`, `World.java`

### Location Model

Colon-delimited hierarchical paths:

```
"Red House"                     → root
"Red House: Kitchen"            → sub-location
"Red House: Kitchen: Stove"     → leaf / object
```

```java
public class Location {
    List<String> parts;    // ["Red House", "Kitchen", "Stove"]
    String original;       // "Red House: Kitchen: Stove"
    String state;          // "Occupied", "Cooking", etc.
}
```

### World Container

Source: `World.java`

```java
public class World {
    Repository<Location> locations;       // HashMap<String, Location>
    Repository<Conversation> conversations;
    Repository<Agent> agents;
}
```

All in-memory. No database. No persistence between restarts.

### World Description for Prompts

Source: `prompts/dto/WorldModel.java`

Constructed per prompt:

```
Available Locations: Red House: Kitchen; Red House: Bedroom; Park; School
John is cooking at Red House: Kitchen. Mary is reading at Park.
```

Excludes the querying agent from the description (agent doesn't see itself in third person).

### Agent Positioning

Movement is abstract — no tile grid, no pathfinding. Backend just sets:

```java
agent.setLocation(world.getLocation("Red House: Kitchen").orElseThrow());
```

Frontend handles visual movement/animation.

### For Super World

- Super World uses a tile grid (from Stanford's approach), not Smallville's abstract locations
- But KEEP the hierarchical location naming for cognitive context:
  - Tile grid for simulation (pathfinding, collision, spatial queries)
  - Named locations for prompts ("Red House: Kitchen" reads better than "tile 23,45")
- Map tiles to named locations via the Tiled map editor's object layers
- SQLite for persistence (not in-memory)

---

## 13. Agent Entity

Source: `entities/Agent.java`

### Fields

```java
public class Agent {
    String fullName;
    String currentActivity;     // "cooking breakfast"
    String currentEmoji;        // "🍳"
    Location location;          // current location reference
    MemoryStream memoryStream;  // all memories
    ActionHistory actionHistory; // log of past actions
}
```

### Agent Summary (used in every prompt)

Generated by combining:
1. Name
2. Innate traits (from Characteristics in memory)
3. Learned traits (LLM-generated from recent memories)
4. Current time
5. Top 3 relevant memories for current context

### Action History

Source: `entities/ActionHistory.java`

Tracks the last N activities for deduplication:
```java
public class ActionHistory {
    private List<String> history = new ArrayList<>();

    public void addAction(String action) {
        history.add(action);
        if (history.size() > 10) history.remove(0);
    }
}
```

### For Super World

- Extend with game-specific fields: `hp`, `inventory`, `skills`, `level`, `autonomyLevel`
- Add `playerInstruction` field for the last player command
- Add `state` enum: IDLE, MOVING, ACTING, CHATTING, EXECUTING, THINKING
- The ActionHistory deduplication prevents agents from repeating the same action — keep this

---

## 14. Event System

Source: `events/`

### EventBus (Observer Pattern via Reflection)

```java
public class EventBus {
    List<SmallvilleListener> handlers = new ArrayList<>();

    public void postEvent(SmallvilleEvent e) {
        for (Object handler : handlers) {
            for (Method m : handler.getClass().getMethods()) {
                if (m.getAnnotation(Listen.class) != null) {
                    if (m.getParameterTypes()[0].isAssignableFrom(e.getClass())) {
                        m.invoke(handler, e);
                    }
                }
            }
        }
    }
}
```

### Event Types

```java
public class AgentUpdateEvent extends SmallvilleEvent {
    Agent agent;
    Location oldLocation;
    Location moveTo;
}
```

### Listener Registration

```java
public class MyListener implements SmallvilleListener {
    @Listen
    void onAgentUpdate(AgentUpdateEvent event) {
        // broadcast to WebSocket clients, log, etc.
    }
}

EventBus.getEventBus().registerListener(new MyListener());
```

### For Super World

- Replace reflection-based dispatch with TypeScript EventEmitter or a typed pub/sub
- Events feed into the simulation loop's state delta broadcasting
- Key events: `agent.moved`, `agent.spoke`, `agent.activityChanged`, `conversation.started`, `conversation.ended`

---

## 15. API Design

Source: `api/v1/SimulationController.java`

### Endpoints

```
POST /state                 → advance time + update all agents
GET  /state                 → current world snapshot

POST /agents                → create agent { name, memories[], location, activity }
GET  /agents                → list all agents
GET  /agents/{name}         → agent state { action, location, emoji, memories }
POST /agents/{name}/ask     → ask agent a question, get in-character response

POST /memories              → add observation { name, description, reactable }
GET  /memories/{name}       → agent's memory history

POST /locations             → create location { name }
POST /locations/{name}      → update location state { state }
GET  /locations             → list all locations

POST /timestep              → set tick duration { numOfMinutes }
GET  /info                  → server info (time, step, prompt history)
```

### Create Agent Request

```json
{
  "name": "John",
  "memories": [
    "Loves cooking",
    "Works at the university",
    "Has a dog named Rex"
  ],
  "location": "Red House: Kitchen",
  "activity": "Preparing dinner"
}
```

Memories are stored as `Characteristic` type (permanent, recency = 0.5).

### State Response

```json
{
  "agents": [
    {
      "name": "John",
      "action": "cooking pasta",
      "location": "Red House: Kitchen",
      "emoji": "👨‍🍳"
    }
  ],
  "locations": [...],
  "conversations": [...]
}
```

### For Super World

- Replace REST with WebSocket messages (real-time, not poll-based)
- The `/state` poll-based update becomes the server's 20 TPS simulation loop
- Agent creation happens at server startup or player connection, not via API
- Keep the "ask agent a question" endpoint — useful for debug and player interaction

---

## 16. Configuration Reference

### config.yaml (Full)

```yaml
apiPath: https://api.openai.com/v1/chat/completions
model: gpt-3.5-turbo
timeFormat: h:mm a
fullTimeFormat: EEEE, MMMM d, h:mm a
yesterdayFormat: EEEE MMMM d
reflectionCutoff: 50
simulationFile: false
maxRetries: 2
```

### Tuning Knobs

| Parameter | Default | Effect |
|-----------|---------|--------|
| `reflectionCutoff` | 50 | Lower = more frequent reflections |
| `maxRetries` | 2 | LLM retry attempts |
| `model` | gpt-3.5-turbo | LLM model for all calls |
| `simulationFile` | false | Load agents from simulation.yaml |

### Simulation Bootstrap (simulation.yaml)

```yaml
world:
  locations:
    - name: "Forest"
      objects:
        - name: "Campfire"
          state: "Extinguished"
    - name: "Red House"
      objects:
        - name: "Kitchen"
        - name: "Bedroom"

agents:
  - name: "Medina"
    location: "Forest: Campfire"
    activity: "Cooking in the forest campfire"
    memories:
      - "Likes to cook"
      - "Lives alone in the forest"
      - "Is friendly but shy"
```

### For Super World

- Agent definitions should include: name, personality traits, initial memories, starting location, autonomy level, game stats
- World definition should reference Tiled map file, not inline locations
- Add LLM-specific config: provider, model, rate limits, cost budget per agent per hour

---

## 17. LLM Call Count Per Full Agent Update

| Pipeline Step | LLM Calls | Notes |
|---------------|:---------:|-------|
| UpdateMemoryWeights | 1 | Batch all unweighted memories |
| UpdatePlans (reaction check) | 1 | "Should I react?" |
| UpdatePlans (long-term) | 1 | Only if plans changed |
| UpdatePlans (short-term) | 1 | Only if plans changed |
| UpdateCurrentActivity | 1 | Always |
| UpdateConversation | 0-1 | Only if conversation triggered |
| UpdateReflection (question) | 0-1 | Only if threshold met |
| UpdateReflection (insight) | 0-1 | Only if threshold met |
| **Total per agent** | **3-7** | **Depending on triggers** |

### Cost Estimation

At ~500 tokens per call (prompt + response), with gpt-3.5-turbo:
- ~3,500 tokens per full agent update
- ~$0.002 per update at gpt-3.5-turbo rates
- 10 agents × 60 updates/hour = $1.20/hour

With Claude Haiku for routine calls and Sonnet for reflections, costs would be comparable.

### For Super World

- The cognition loop should NOT run every tick (20 TPS would be insane)
- Stagger: FAST tier (no LLM) every tick, MEDIUM tier every 5-15s, SLOW tier every 30s-5min
- Batch multiple agents into single LLM calls where possible
- Cache identical prompts (same state = same decision)
