export type ParsedCommand =
  | { type: "move"; target: string }
  | { type: "build"; buildingType: string; position?: string }
  | { type: "upgrade"; buildingType: string }
  | { type: "gather"; resourceType: string }
  | { type: "talk"; targetName: string }
  | { type: "trade"; action: "buy" | "sell"; item: string; quantity?: number }
  | { type: "status" }
  | { type: "set_mode"; mode: string }
  | { type: "focus"; goal: string }
  | { type: "craft"; recipe: string }
  | { type: "explore"; area?: string }
  | { type: "attack"; targetName: string }
  | { type: "defend" }
  | { type: "rest" }
  | { type: "help" }
  | { type: "unknown"; rawText: string };

// ─── Direction aliases ───────────────────────────────────────────────────────

const DIRECTION_ALIASES: Record<string, string> = {
  n: "north", s: "south", e: "east", w: "west",
  u: "up", d: "down", l: "left", r: "right",
  north: "north", south: "south", east: "east", west: "west",
  up: "up", down: "down", left: "left", right: "right",
  northeast: "northeast", northwest: "northwest",
  southeast: "southeast", southwest: "southwest",
  ne: "northeast", nw: "northwest", se: "southeast", sw: "southwest",
};

// ─── Building name aliases ───────────────────────────────────────────────────

const BUILDING_ALIASES: Record<string, string> = {
  farm: "farm", mine: "mine", lumberyard: "lumberyard",
  hearth: "hearth", homestead: "homestead", house: "homestead",
  watchtower: "watchtower", tower: "watchtower",
  barracks: "barracks", archery: "archery_range",
  "archery range": "archery_range", "archery_range": "archery_range",
  library: "library", monastery: "monastery",
  market: "market_stall", "market stall": "market_stall", "market_stall": "market_stall",
  silo: "silo", warehouse: "warehouse",
  workshop: "workshop", forge: "forge", smithy: "forge",
  kitchen: "kitchen", turret: "turret", bombard: "bombard",
  wall: "wall",
};

// ─── Resource aliases ────────────────────────────────────────────────────────

const RESOURCE_ALIASES: Record<string, string> = {
  wood: "wood", lumber: "wood", trees: "wood", tree: "wood", timber: "wood",
  stone: "stone", rock: "stone", rocks: "stone", boulders: "stone",
  metal: "metal", iron: "metal", ore: "metal",
  food: "food", crops: "food", wheat: "food", berries: "food",
  gold: "coin", coin: "coin", coins: "coin", money: "coin",
  essence: "essence", arcana: "arcana", stardust: "stardust",
};

// ─── Local parser ────────────────────────────────────────────────────────────

/** Parse commands locally without LLM. Returns null if it can't parse. */
export function parseLocal(text: string): ParsedCommand | null {
  const raw = text.trim();
  const lower = raw.toLowerCase();
  const words = lower.split(/\s+/);
  const first = words[0];
  const rest = words.slice(1).join(" ");

  // Single-word commands
  if (lower === "status" || lower === "stats" || lower === "info") {
    return { type: "status" };
  }
  if (lower === "help" || lower === "?") {
    return { type: "help" };
  }
  if (lower === "rest" || lower === "sleep" || lower === "heal") {
    return { type: "rest" };
  }
  if (lower === "defend" || lower === "guard") {
    return { type: "defend" };
  }
  if (lower === "explore" || lower === "wander") {
    return { type: "explore" };
  }

  // Movement: "go <dir>", "move <dir>", "walk <dir>", or just "<dir>"
  if (first === "go" || first === "move" || first === "walk" || first === "run") {
    if (rest) {
      const dir = DIRECTION_ALIASES[rest];
      if (dir) return { type: "move", target: dir };
      // Could be "go to <name>"
      const nameTarget = rest.replace(/^to\s+/, "");
      return { type: "move", target: nameTarget };
    }
  }
  // Bare direction: "north", "n", "left", etc.
  if (DIRECTION_ALIASES[lower]) {
    return { type: "move", target: DIRECTION_ALIASES[lower] };
  }

  // Building: "build <type>", "construct <type>", "place <type>"
  if (first === "build" || first === "construct" || first === "place") {
    if (!rest) return { type: "help" };
    // Try exact match first, then partial
    const buildingId = BUILDING_ALIASES[rest] ?? findBuildingAlias(rest);
    if (buildingId) {
      return { type: "build", buildingType: buildingId };
    }
    // Pass raw through — handleCommand will try it
    return { type: "build", buildingType: rest.replace(/^a\s+/, "").replace(/\s+/g, "_") };
  }

  // Gathering: "gather <resource>", "chop <resource>", "mine <resource>", "harvest <resource>"
  if (first === "gather" || first === "chop" || first === "mine" || first === "harvest" || first === "collect" || first === "pick") {
    const resource = RESOURCE_ALIASES[rest] ?? rest;
    return { type: "gather", resourceType: resource || "wood" };
  }

  // Crafting: "craft <recipe>", "make <recipe>"
  if (first === "craft" || first === "make" || first === "create") {
    return { type: "craft", recipe: rest || "unknown" };
  }

  // Talk: "talk to <name>", "speak to <name>", "chat with <name>"
  if (first === "talk" || first === "speak" || first === "chat") {
    const name = rest.replace(/^(to|with)\s+/, "");
    return { type: "talk", targetName: name || "someone" };
  }

  // Attack: "attack <name>", "fight <name>", "hit <name>"
  if (first === "attack" || first === "fight" || first === "hit" || first === "kill") {
    return { type: "attack", targetName: rest || "enemy" };
  }

  // Explore: "explore <area>"
  if (first === "explore" || first === "scout") {
    return { type: "explore", area: rest || undefined };
  }

  // Trade: "buy <item>", "sell <item>"
  if (first === "buy" || first === "sell") {
    const parts = rest.match(/^(\d+)?\s*(.+)$/);
    const quantity = parts?.[1] ? parseInt(parts[1]) : undefined;
    const item = parts?.[2] || rest;
    return { type: "trade", action: first as "buy" | "sell", item, quantity };
  }

  return null;
}

function findBuildingAlias(text: string): string | undefined {
  // Strip "a " prefix: "a farm" -> "farm"
  const cleaned = text.replace(/^a\s+/, "");
  if (BUILDING_ALIASES[cleaned]) return BUILDING_ALIASES[cleaned];
  // Try partial match
  for (const [alias, id] of Object.entries(BUILDING_ALIASES)) {
    if (cleaned.includes(alias)) return id;
  }
  return undefined;
}
