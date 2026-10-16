import type { AgentProfile, ArchetypeHint } from "@super-world/shared";
import type { AgentAction } from "./execute.js";
import type { PlotState, NearbyResourceNode } from "../pipeline/agent-update.js";

// ─── Types ──────────────────────────────────────────────────────────────────

export interface StrategyContext {
  profile: AgentProfile;
  position: { col: number; row: number };
  plotState: PlotState | null;
  nearbyResources: NearbyResourceNode[];
  nearbyEntities: Array<{
    id: string;
    name: string;
    type: string;
    position: { col: number; row: number };
  }>;
  findPath: (target: { col: number; row: number }) => Array<{ col: number; row: number }>;
  currentTick: number;
}

// ─── Archetype Priorities ───────────────────────────────────────────────────

/**
 * Each archetype has weighted priorities for different action categories.
 * Higher weight = more likely to choose that action.
 */
const ARCHETYPE_WEIGHTS: Record<ArchetypeHint, {
  build: number;
  gather: number;
  defense: number;
  social: number;
  explore: number;
  craft: number;
}> = {
  builder:  { build: 5, gather: 4, defense: 3, social: 1, explore: 1, craft: 3 },
  warrior:  { build: 2, gather: 2, defense: 5, social: 2, explore: 3, craft: 2 },
  merchant: { build: 2, gather: 3, defense: 1, social: 5, explore: 2, craft: 3 },
  scholar:  { build: 3, gather: 2, defense: 1, social: 4, explore: 3, craft: 2 },
  explorer: { build: 1, gather: 3, defense: 1, social: 2, explore: 5, craft: 1 },
  social:   { build: 2, gather: 2, defense: 1, social: 5, explore: 2, craft: 2 },
  hermit:   { build: 4, gather: 5, defense: 3, social: 0, explore: 2, craft: 4 },
};

/** Trait modifiers — adjust weights based on personality traits. */
const TRAIT_MODIFIERS: Record<string, Partial<Record<string, number>>> = {
  cautious:     { defense: 2, explore: -1 },
  ambitious:    { build: 2, gather: 1 },
  social:       { social: 2, explore: 1 },
  friendly:     { social: 1 },
  greedy:       { gather: 2, social: -1 },
  curious:      { explore: 2 },
  disciplined:  { defense: 1, build: 1 },
  protective:   { defense: 2 },
  constructive: { build: 2, craft: 1 },
  introverted:  { social: -2, explore: 1 },
  shrewd:       { gather: 1, social: 1 },
  honorable:    { defense: 1 },
  meticulous:   { craft: 2, build: 1 },
  kind:         { social: 1, defense: 1 },
  patient:      { build: 1, craft: 1 },
};

// ─── Building Priority Lists ────────────────────────────────────────────────

/** Essential early-game buildings by priority. */
const CORE_BUILD_ORDER = ["hearth", "homestead"];

/** Production buildings by archetype preference. */
const BUILD_PRIORITIES: Record<ArchetypeHint, string[]> = {
  builder:  ["farm", "lumberyard", "mine", "workshop", "forge", "warehouse", "silo", "watchtower"],
  warrior:  ["barracks", "archery_range", "watchtower", "forge", "farm", "mine"],
  merchant: ["market_stall", "warehouse", "farm", "lumberyard", "silo", "workshop"],
  scholar:  ["library", "workshop", "farm", "homestead", "mine"],
  explorer: ["farm", "homestead", "watchtower", "lumberyard"],
  social:   ["market_stall", "library", "homestead", "farm", "kitchen"],
  hermit:   ["farm", "mine", "lumberyard", "silo", "workshop", "forge", "kitchen"],
};

/** Resources needed for early buildings — guides gathering priorities. */
const RESOURCE_PRIORITY: Record<string, number> = {
  wood: 5,
  stone: 4,
  metal: 2,
  food: 3,
  coin: 1,
};

// ─── Building Costs (mirrored from world-engine for strategy use) ───────────

const BUILDING_COSTS: Record<string, Record<string, number>> = {
  hearth:        { wood: 30, stone: 20 },
  homestead:     { wood: 20, stone: 10 },
  farm:          { wood: 20, stone: 10 },
  mine:          { wood: 25, stone: 15 },
  lumberyard:    { wood: 15, stone: 10 },
  watchtower:    { wood: 25, stone: 30 },
  barracks:      { wood: 40, stone: 30 },
  archery_range: { wood: 30, stone: 15 },
  library:       { wood: 30, stone: 25 },
  market_stall:  { wood: 15, stone: 5 },
  silo:          { wood: 20, stone: 15 },
  warehouse:     { wood: 25, stone: 20 },
  workshop:      { wood: 25, stone: 15 },
  forge:         { wood: 20, stone: 25, metal: 10 },
  kitchen:       { wood: 20, stone: 15 },
};

const BUILDING_PREREQUISITES: Record<string, string[]> = {
  hearth: [],
  homestead: ["hearth"],
  farm: ["hearth"],
  mine: ["hearth"],
  lumberyard: ["hearth"],
  watchtower: ["hearth"],
  barracks: ["hearth"],
  archery_range: ["hearth"],
  library: ["hearth"],
  market_stall: ["hearth"],
  silo: ["hearth"],
  warehouse: ["hearth"],
  workshop: ["hearth"],
  forge: ["workshop"],
  kitchen: ["hearth"],
};

// ─── Strategy Engine ────────────────────────────────────────────────────────

/** Choose the best autonomous action based on world state and personality. */
export function chooseAction(ctx: StrategyContext): AgentAction {
  const weights = getPersonalityWeights(ctx.profile);

  // Score each possible action category
  const candidates: Array<{ action: AgentAction; score: number }> = [];

  // 1. Build action
  const buildAction = evaluateBuild(ctx, weights.build);
  if (buildAction) candidates.push(buildAction);

  // 2. Gather action
  const gatherAction = evaluateGather(ctx, weights.gather);
  if (gatherAction) candidates.push(gatherAction);

  // 3. Social action (talk to nearby characters)
  const socialAction = evaluateSocial(ctx, weights.social);
  if (socialAction) candidates.push(socialAction);

  // 4. Explore action
  const exploreAction = evaluateExplore(ctx, weights.explore);
  if (exploreAction) candidates.push(exploreAction);

  // 5. Rest action (if low HP — always high priority)
  const restAction = evaluateRest(ctx);
  if (restAction) candidates.push(restAction);

  // Sort by score, pick the best
  candidates.sort((a, b) => b.score - a.score);

  if (candidates.length > 0) {
    return candidates[0]!.action;
  }

  // Fallback: explore
  return {
    type: "move",
    targetPosition: randomNearbyPosition(ctx.position),
    description: "Wander around looking for something to do",
  };
}

// ─── Personality Weights ────────────────────────────────────────────────────

function getPersonalityWeights(profile: AgentProfile): Record<string, number> {
  const base = ARCHETYPE_WEIGHTS[profile.archetype] ?? ARCHETYPE_WEIGHTS.builder;
  const weights: Record<string, number> = { ...base };

  // Apply trait modifiers
  for (const trait of profile.traits) {
    const mods = TRAIT_MODIFIERS[trait.toLowerCase()];
    if (mods) {
      for (const [key, delta] of Object.entries(mods)) {
        weights[key] = Math.max(0, (weights[key] ?? 0) + (delta ?? 0));
      }
    }
  }

  return weights;
}

// ─── Build Evaluation ───────────────────────────────────────────────────────

function evaluateBuild(
  ctx: StrategyContext,
  weight: number,
): { action: AgentAction; score: number } | null {
  if (!ctx.plotState) return null;
  if (weight <= 0) return null;

  // Don't build if something is already under construction
  if (ctx.plotState.buildingsUnderConstruction.length > 0) return null;

  const existing = new Set(ctx.plotState.buildingDefIds);
  const resources = ctx.plotState.storedResources;

  // Find the next building to build
  const nextBuilding = pickNextBuilding(ctx.profile.archetype, existing, resources);
  if (!nextBuilding) return null;

  // Score: higher if we can afford it, lower if we need to gather first
  const cost = BUILDING_COSTS[nextBuilding];
  if (!cost) return null;

  const canAffordIt = canAffordCost(resources, cost);
  if (!canAffordIt) return null;

  // Base score from weight, bonus for having resources ready
  const score = weight * 10;

  return {
    action: {
      type: "build",
      targetPosition: ctx.position,
      targetEntityId: nextBuilding,
      description: `Build a ${nextBuilding}`,
    },
    score,
  };
}

function pickNextBuilding(
  archetype: ArchetypeHint,
  existing: Set<string>,
  resources: Record<string, number>,
): string | null {
  // Core buildings first (hearth, homestead)
  for (const building of CORE_BUILD_ORDER) {
    if (!existing.has(building)) {
      const cost = BUILDING_COSTS[building];
      if (cost && canAffordCost(resources, cost)) {
        return building;
      }
      // Need this building but can't afford it — don't skip ahead
      return null;
    }
  }

  // Archetype-specific priority list
  const priorities = BUILD_PRIORITIES[archetype] ?? BUILD_PRIORITIES.builder;
  for (const building of priorities) {
    if (existing.has(building)) continue;

    // Check prerequisites
    const prereqs = BUILDING_PREREQUISITES[building] ?? [];
    if (prereqs.some((p) => !existing.has(p))) continue;

    const cost = BUILDING_COSTS[building];
    if (cost && canAffordCost(resources, cost)) {
      return building;
    }
  }

  return null;
}

// ─── Gather Evaluation ──────────────────────────────────────────────────────

function evaluateGather(
  ctx: StrategyContext,
  weight: number,
): { action: AgentAction; score: number } | null {
  if (weight <= 0) return null;
  if (ctx.nearbyResources.length === 0) return null;

  // Determine what resource we need most
  const neededResource = getMostNeededResource(ctx);
  if (!neededResource) return null;

  // Find the closest non-depleted node of that type
  const node = findBestResourceNode(ctx, neededResource);
  if (!node) {
    // Try any non-depleted resource node
    const anyNode = ctx.nearbyResources
      .filter((n) => !n.depleted && n.amount > 0)
      .sort((a, b) => distance(ctx.position, a.position) - distance(ctx.position, b.position))[0];

    if (!anyNode) return null;

    return {
      action: {
        type: "gather",
        targetEntityId: anyNode.id,
        targetPosition: anyNode.position,
        description: `Gather ${anyNode.resourceType} from nearby`,
      },
      score: weight * 6,
    };
  }

  // Higher score when we really need resources (no plot or low resources)
  const urgency = ctx.plotState ? calculateResourceUrgency(ctx.plotState.storedResources) : 10;
  const score = weight * urgency;

  return {
    action: {
      type: "gather",
      targetEntityId: node.id,
      targetPosition: node.position,
      description: `Gather ${node.resourceType}`,
    },
    score,
  };
}

function getMostNeededResource(ctx: StrategyContext): string | null {
  if (!ctx.plotState) {
    // No plot — gather wood (cheapest building material)
    return "wood";
  }

  const resources = ctx.plotState.storedResources;
  const existing = new Set(ctx.plotState.buildingDefIds);

  // Check what the next building needs
  const nextBuilding = pickNextBuildingNeeds(ctx.profile.archetype, existing);
  if (nextBuilding) {
    const cost = BUILDING_COSTS[nextBuilding];
    if (cost) {
      // Find the resource we're shortest on
      let worstRatio = Infinity;
      let worstResource: string | null = null;
      for (const [res, needed] of Object.entries(cost)) {
        const have = resources[res] ?? 0;
        const ratio = have / needed;
        if (ratio < worstRatio) {
          worstRatio = ratio;
          worstResource = res;
        }
      }
      if (worstResource && worstRatio < 1) return worstResource;
    }
  }

  // General: gather whatever we have least of
  const sortedByAmount = Object.entries(RESOURCE_PRIORITY)
    .map(([res, priority]) => ({
      res,
      priority,
      amount: resources[res] ?? 0,
    }))
    .sort((a, b) => {
      // Score: lower amount + higher priority = gather first
      const scoreA = a.amount - a.priority * 10;
      const scoreB = b.amount - b.priority * 10;
      return scoreA - scoreB;
    });

  return sortedByAmount[0]?.res ?? "wood";
}

/** Like pickNextBuilding but doesn't check affordability — just finds what we'd WANT to build. */
function pickNextBuildingNeeds(
  archetype: ArchetypeHint,
  existing: Set<string>,
): string | null {
  for (const building of CORE_BUILD_ORDER) {
    if (!existing.has(building)) return building;
  }

  const priorities = BUILD_PRIORITIES[archetype] ?? BUILD_PRIORITIES.builder;
  for (const building of priorities) {
    if (existing.has(building)) continue;
    const prereqs = BUILDING_PREREQUISITES[building] ?? [];
    if (prereqs.some((p) => !existing.has(p))) continue;
    return building;
  }

  return null;
}

function findBestResourceNode(
  ctx: StrategyContext,
  resourceType: string,
): NearbyResourceNode | null {
  return (
    ctx.nearbyResources
      .filter((n) => n.resourceType === resourceType && !n.depleted && n.amount > 0)
      .sort((a, b) => distance(ctx.position, a.position) - distance(ctx.position, b.position))[0] ?? null
  );
}

function calculateResourceUrgency(resources: Record<string, number>): number {
  const total = Object.values(resources).reduce((sum, v) => sum + v, 0);
  if (total < 20) return 10;
  if (total < 50) return 8;
  if (total < 100) return 6;
  if (total < 200) return 4;
  return 2;
}

// ─── Social Evaluation ──────────────────────────────────────────────────────

function evaluateSocial(
  ctx: StrategyContext,
  weight: number,
): { action: AgentAction; score: number } | null {
  if (weight <= 0) return null;

  const nearbyCharacters = ctx.nearbyEntities.filter(
    (e) => e.type === "character" && e.id !== ctx.profile.id,
  );
  if (nearbyCharacters.length === 0) return null;

  const target = nearbyCharacters[0]!;
  const score = weight * 3;

  return {
    action: {
      type: "talk",
      targetEntityId: target.id,
      targetPosition: target.position,
      description: `Talk to ${target.name}`,
    },
    score,
  };
}

// ─── Explore Evaluation ─────────────────────────────────────────────────────

function evaluateExplore(
  ctx: StrategyContext,
  weight: number,
): { action: AgentAction; score: number } | null {
  if (weight <= 0) return null;

  // Lower priority than building/gathering — only explore when nothing else to do
  const score = weight * 2;
  const target = randomNearbyPosition(ctx.position);

  return {
    action: {
      type: "move",
      targetPosition: target,
      description: "Explore the surroundings",
    },
    score,
  };
}

// ─── Rest Evaluation ────────────────────────────────────────────────────────

function evaluateRest(
  _ctx: StrategyContext,
): { action: AgentAction; score: number } | null {
  // Rest is handled by the action executor when HP is low
  // We could add a time-based rest here (e.g., rest at night)
  return null;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function canAffordCost(
  resources: Record<string, number>,
  cost: Record<string, number>,
): boolean {
  for (const [res, needed] of Object.entries(cost)) {
    if ((resources[res] ?? 0) < needed) return false;
  }
  return true;
}

function distance(
  a: { col: number; row: number },
  b: { col: number; row: number },
): number {
  return Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
}

function randomNearbyPosition(
  pos: { col: number; row: number },
): { col: number; row: number } {
  const dx = Math.floor(Math.random() * 10) - 5;
  const dy = Math.floor(Math.random() * 10) - 5;
  return {
    col: Math.max(0, Math.min(63, pos.col + dx)),
    row: Math.max(0, Math.min(63, pos.row + dy)),
  };
}
