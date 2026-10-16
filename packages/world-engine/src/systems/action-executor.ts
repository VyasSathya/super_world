import type {
  TileCoord,
  ResourceBundle,
  ResourceType,
  CombatResult,
  SkillType,
} from "@super-world/shared";
import type { World } from "../world.js";
import type { WorldObject } from "../entities/object.js";
import { addResources, canAfford, subtractResources } from "../economy/resources.js";
import { resolveCombat } from "./combat.js";
import { grantXP } from "./skills.js";
import { BUILDING_REGISTRY } from "../base/building.js";
import { RECIPE_REGISTRY } from "../economy/crafting.js";

// Re-declare action types locally to avoid a circular dependency on agent-brain.
// These mirror the definitions in @super-world/agent-brain/cognition/execute.

export type ActionType =
  | "move"
  | "build"
  | "gather"
  | "craft"
  | "trade"
  | "talk"
  | "idle"
  | "fight"
  | "rest";

export interface AgentAction {
  type: ActionType;
  targetPosition?: TileCoord;
  targetEntityId?: string;
  path?: TileCoord[];
  description: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Default ticks for gathering (before stat/skill modifiers). */
const BASE_GATHER_TICKS = 40;

/** Default ticks for resting. */
const REST_TICKS = 60;

/** Default ticks for trade interaction. */
const TRADE_TICKS = 20;

/** Default ticks for talk interaction. */
const TALK_TICKS = 20;

/** Base resources gathered per gather cycle (before modifiers). */
const BASE_GATHER_AMOUNT = 3;

/** HP recovered on rest (fraction of maxHp). */
const REST_HEAL_FRACTION = 0.25;

/** Search radius for finding nearby resource nodes or buildings. */
const SEARCH_RADIUS = 3;

/** XP granted per gather cycle. */
const GATHER_XP = 10;

/** XP granted per build completion. */
const BUILD_XP = 25;

/** XP granted per combat action. */
const COMBAT_XP = 15;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Map resource types to the skill used for gathering them. */
const RESOURCE_SKILL_MAP: Record<string, string> = {
  wood: "woodcutting",
  stone: "mining",
  metal: "mining",
  food: "farming",
};

/** Known building keywords in action descriptions, mapped to building def IDs. */
const BUILDING_KEYWORDS: Array<{ keywords: string[]; defId: string }> = [
  { keywords: ["hearth", "town hall", "castle"], defId: "hearth" },
  { keywords: ["homestead", "house", "dwelling"], defId: "homestead" },
  { keywords: ["watchtower", "tower"], defId: "watchtower" },
  { keywords: ["archery", "range"], defId: "archery_range" },
  { keywords: ["barracks", "quarters"], defId: "barracks" },
  { keywords: ["library"], defId: "library" },
  { keywords: ["market", "stall"], defId: "market_stall" },
  { keywords: ["farm", "crop"], defId: "farm" },
  { keywords: ["mine"], defId: "mine" },
  { keywords: ["lumberyard", "lumber"], defId: "lumberyard" },
  { keywords: ["silo"], defId: "silo" },
  { keywords: ["warehouse", "storage"], defId: "warehouse" },
  { keywords: ["workshop"], defId: "workshop" },
  { keywords: ["forge", "smithy", "anvil"], defId: "forge" },
  { keywords: ["kitchen"], defId: "kitchen" },
];

/** Crafting building categories that qualify as "crafting stations". */
const CRAFTING_BUILDING_IDS = new Set(["workshop", "forge", "kitchen"]);

function tileEquals(a: TileCoord, b: TileCoord): boolean {
  return a.col === b.col && a.row === b.row;
}

function inferBuildingDefId(description: string): string | undefined {
  const lower = description.toLowerCase();
  for (const { keywords, defId } of BUILDING_KEYWORDS) {
    if (keywords.some((kw) => lower.includes(kw))) {
      return defId;
    }
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Interfaces
// ---------------------------------------------------------------------------

export interface ActiveAction {
  type: ActionType;
  phase: "approaching" | "executing" | "complete";
  targetPosition?: TileCoord;
  targetEntityId?: string;
  /** For build actions: which building to place. */
  buildingDefId?: string;
  /** For craft actions: which recipe to execute. */
  recipeId?: string;
  /** Ticks spent in executing phase. */
  progress: number;
  /** Total ticks needed to complete the executing phase. */
  totalTicks: number;
  /** Description from the original action. */
  description: string;
}

export interface ActionResult {
  characterId: string;
  type: ActionType;
  success: boolean;
  description: string;
  /** Resources gathered/produced. */
  resourcesChanged?: ResourceBundle;
  /** Building placed. */
  buildingPlaced?: string;
  /** XP granted. */
  xpGranted?: Record<string, number>;
  /** Combat result. */
  combatResult?: CombatResult;
}

// ---------------------------------------------------------------------------
// ActionExecutor
// ---------------------------------------------------------------------------

export class ActionExecutor {
  private activeActions: Map<string, ActiveAction> = new Map();

  constructor(private world: World) {}

  // ── Public API ──────────────────────────────────────────────────────────

  /** Set a new action for a character (replacing any current action). */
  setAction(characterId: string, action: AgentAction): void {
    const character = this.world.getCharacter(characterId);
    if (!character) {
      console.warn(`[ActionExecutor] setAction: character "${characterId}" not found, ignoring action "${action.type}"`);
      return;
    }

    // Idle: just clear any action and set animation.
    if (action.type === "idle") {
      this.activeActions.delete(characterId);
      character.animationState = "idle";
      return;
    }

    // Set the path on the character if the action provides one.
    if (action.path && action.path.length > 0) {
      character.setPath(action.path);
    }

    const active = this.buildActiveAction(characterId, action);
    if (!active) {
      console.warn(`[ActionExecutor] setAction: could not build action "${action.type}" for "${characterId}" (${action.description})`);
      this.activeActions.delete(characterId);
      character.animationState = "idle";
      return;
    }

    this.activeActions.set(characterId, active);

    // Start animation immediately for approaching phase.
    if (active.phase === "approaching") {
      character.animationState = "walking";
    } else {
      character.animationState = this.animationForType(active.type);
    }
  }

  /** Get the current active action for a character. */
  getAction(characterId: string): ActiveAction | undefined {
    return this.activeActions.get(characterId);
  }

  /** Clear a character's action. */
  clearAction(characterId: string): void {
    this.activeActions.delete(characterId);
  }

  /** Process all active actions for one tick. Returns array of completed action results. */
  tick(): ActionResult[] {
    const results: ActionResult[] = [];

    for (const [characterId, action] of this.activeActions) {
      const character = this.world.getCharacter(characterId);
      if (!character || !character.alive) {
        this.activeActions.delete(characterId);
        continue;
      }

      switch (action.phase) {
        case "approaching": {
          const arrived = this.checkArrival(characterId, action);
          if (arrived) {
            // Transition to executing (or complete for move).
            if (action.type === "move") {
              action.phase = "complete";
            } else {
              action.phase = "executing";
              character.animationState = this.animationForType(action.type);
            }
          }
          break;
        }

        case "executing": {
          action.progress++;
          if (action.progress >= action.totalTicks) {
            action.phase = "complete";
            const result = this.completeAction(characterId, action);
            results.push(result);
          }
          break;
        }

        case "complete": {
          // Clean up: set idle and remove the action.
          character.animationState = "idle";
          this.activeActions.delete(characterId);
          break;
        }
      }
    }

    return results;
  }

  // ── Action Construction ─────────────────────────────────────────────────

  private buildActiveAction(
    characterId: string,
    action: AgentAction,
  ): ActiveAction | null {
    const character = this.world.getCharacter(characterId);
    if (!character) return null;

    const targetPosition = action.targetPosition ?? { ...character.position };
    const atTarget = tileEquals(character.position, targetPosition);
    const needsApproach = !atTarget && action.type !== "idle";

    switch (action.type) {
      case "move":
        return {
          type: "move",
          phase: "approaching",
          targetPosition,
          progress: 0,
          totalTicks: 0, // Move has no executing phase.
          description: action.description,
        };

      case "gather": {
        // Find nearest resource node.
        const node = this.findNearestResourceNode(
          targetPosition,
          action.targetEntityId,
        );
        if (!node) {
          console.warn(`[ActionExecutor] gather: no resource node found near (${targetPosition.col}, ${targetPosition.row}) for "${characterId}"`);
          return null;
        }
        const nodePos = node.position;

        const resourceType = node.resourceType;
        if (!resourceType) {
          console.warn(`[ActionExecutor] gather: resource node "${node.id}" has no resourceType`);
          return null;
        }
        const skillName = RESOURCE_SKILL_MAP[resourceType];
        if (!skillName) {
          console.warn(`[ActionExecutor] gather: no skill mapped for resource type "${resourceType}"`);
          return null;
        }
        const skillLevel = character.getSkillLevel(skillName as SkillType);
        const modifier = character.stats.gatherRate * (1 + skillLevel * 0.1);
        const totalTicks = Math.max(10, Math.floor(BASE_GATHER_TICKS / modifier));

        return {
          type: "gather",
          phase: needsApproach && !tileEquals(character.position, nodePos)
            ? "approaching"
            : "executing",
          targetPosition: nodePos,
          targetEntityId: node.id,
          progress: 0,
          totalTicks,
          description: action.description,
        };
      }

      case "build": {
        const buildingDefId =
          action.targetEntityId ??
          inferBuildingDefId(action.description);
        if (!buildingDefId) return null;

        const def = BUILDING_REGISTRY.get(buildingDefId);
        if (!def) return null;

        const buildSkillLevel = character.getSkillLevel("building");
        const modifier = character.stats.buildRate * (1 + buildSkillLevel * 0.1);
        const totalTicks = Math.max(
          20,
          Math.floor(def.levels[0].buildTimeTicks / modifier),
        );

        return {
          type: "build",
          phase: needsApproach ? "approaching" : "executing",
          targetPosition,
          buildingDefId,
          progress: 0,
          totalTicks,
          description: action.description,
        };
      }

      case "craft": {
        // Determine recipe from description or targetEntityId.
        const recipeId = action.targetEntityId ?? this.inferRecipeId(action.description);
        if (!recipeId) {
          console.warn(`[ActionExecutor] craft: could not determine recipe from "${action.description}"`);
          return null;
        }
        const recipe = RECIPE_REGISTRY.get(recipeId);
        if (!recipe) {
          console.warn(`[ActionExecutor] craft: unknown recipe "${recipeId}"`);
          return null;
        }
        const totalTicks = Math.max(10, Math.floor(recipe.craftTimeTicks / character.stats.craftRate));

        // Find nearest crafting building.
        const craftBuilding = this.findNearestCraftingBuilding(character.position);
        if (!craftBuilding) {
          console.warn(`[ActionExecutor] craft: no crafting building found for "${characterId}"`);
          return null;
        }
        const craftPos = craftBuilding.position;

        return {
          type: "craft",
          phase: needsApproach && !tileEquals(character.position, craftPos)
            ? "approaching"
            : "executing",
          targetPosition: craftPos,
          recipeId,
          progress: 0,
          totalTicks,
          description: action.description,
        };
      }

      case "rest":
        return {
          type: "rest",
          phase: needsApproach ? "approaching" : "executing",
          targetPosition,
          progress: 0,
          totalTicks: REST_TICKS,
          description: action.description,
        };

      case "fight": {
        const targetId = action.targetEntityId;
        if (!targetId) return null;

        const defender = this.world.getCharacter(targetId);
        if (!defender || !defender.alive) return null;

        const fightTarget = defender.position;

        return {
          type: "fight",
          phase: tileEquals(character.position, fightTarget) ? "executing" : "approaching",
          targetPosition: fightTarget,
          targetEntityId: targetId,
          progress: 0,
          totalTicks: 1, // Immediate combat resolution.
          description: action.description,
        };
      }

      case "trade":
        return {
          type: "trade",
          phase: needsApproach ? "approaching" : "executing",
          targetPosition,
          targetEntityId: action.targetEntityId,
          progress: 0,
          totalTicks: TRADE_TICKS,
          description: action.description,
        };

      case "talk": {
        // Walk to target character if specified.
        let talkPos = targetPosition;
        if (action.targetEntityId) {
          const partner = this.world.getCharacter(action.targetEntityId);
          if (partner) talkPos = partner.position;
        }

        return {
          type: "talk",
          phase: tileEquals(character.position, talkPos) ? "executing" : "approaching",
          targetPosition: talkPos,
          targetEntityId: action.targetEntityId,
          progress: 0,
          totalTicks: TALK_TICKS,
          description: action.description,
        };
      }

      default:
        return null;
    }
  }

  // ── Phase: Approaching ──────────────────────────────────────────────────

  /** Check if the character has arrived at the target. Returns true if at target. */
  private checkArrival(characterId: string, action: ActiveAction): boolean {
    const character = this.world.getCharacter(characterId);
    if (!character) return false;

    // For fight actions, update the target position to follow the defender.
    if (action.type === "fight" && action.targetEntityId) {
      const defender = this.world.getCharacter(action.targetEntityId);
      if (defender) {
        action.targetPosition = { ...defender.position };
      }
    }

    if (action.targetPosition && tileEquals(character.position, action.targetPosition)) {
      character.clearPath();
      return true;
    }

    // Also complete approach if path is exhausted (close enough).
    if (!character.hasPath()) {
      return true;
    }

    return false;
  }

  // ── Phase: Complete ─────────────────────────────────────────────────────

  private completeAction(characterId: string, action: ActiveAction): ActionResult {
    switch (action.type) {
      case "gather":
        return this.completeGather(characterId, action);
      case "build":
        return this.completeBuild(characterId, action);
      case "craft":
        return this.completeCraft(characterId, action);
      case "rest":
        return this.completeRest(characterId, action);
      case "fight":
        return this.completeFight(characterId, action);
      case "trade":
        return this.completeTrade(characterId, action);
      case "talk":
        return this.completeTalk(characterId, action);
      default:
        console.warn(`[ActionExecutor] completeAction: unexpected action type "${action.type}" for "${characterId}"`);
        return this.failResult(characterId, action, `Unexpected action type "${action.type}"`);
    }
  }

  // ── Gather ──────────────────────────────────────────────────────────────

  private completeGather(characterId: string, action: ActiveAction): ActionResult {
    const character = this.world.getCharacter(characterId);
    if (!character) {
      return this.failResult(characterId, action, "Character not found");
    }

    // Find the resource node.
    let node: WorldObject | undefined;
    if (action.targetEntityId) {
      node = this.world.getWorldObject(action.targetEntityId);
    }
    if (!node && action.targetPosition) {
      node = this.findNearestResourceNode(action.targetPosition);
    }

    if (!node || node.depleted || !node.resourceType || !node.resourceAmount) {
      return this.failResult(characterId, action, "No available resource node");
    }

    const resourceType = node.resourceType as ResourceType;
    const skillName = RESOURCE_SKILL_MAP[resourceType];
    if (!skillName) {
      return this.failResult(characterId, action, `No skill mapped for resource type "${resourceType}"`);
    }
    const skillLevel = character.getSkillLevel(skillName as SkillType);
    const modifier = character.stats.gatherRate * (1 + skillLevel * 0.1);

    const gatherAmount = Math.min(
      Math.ceil(BASE_GATHER_AMOUNT * modifier),
      node.resourceAmount,
    );

    // Decrement resource node.
    node.resourceAmount -= gatherAmount;
    if (node.resourceAmount <= 0) {
      node.resourceAmount = 0;
      node.depleted = true;
    }

    // Add resources to plot storage.
    const plot = this.world.plotManager.getPlotByOwner(characterId);
    if (!plot) {
      return this.failResult(characterId, action, "No plot owned — gathered resources have nowhere to go");
    }
    const resourcesGained: ResourceBundle = { [resourceType]: gatherAmount };
    plot.storedResources = addResources(plot.storedResources, resourcesGained);

    // Grant XP.
    const xpGranted: Record<string, number> = {};
    const skill = character.skills.get(skillName as SkillType);
    if (skill) {
      grantXP(skill, GATHER_XP);
      xpGranted[skillName] = GATHER_XP;
    } else {
      console.warn(`[ActionExecutor] gather: character "${characterId}" has no "${skillName}" skill, XP not granted`);
    }

    return {
      characterId,
      type: "gather",
      success: true,
      description: action.description,
      resourcesChanged: resourcesGained,
      xpGranted,
    };
  }

  // ── Build ───────────────────────────────────────────────────────────────

  private completeBuild(characterId: string, action: ActiveAction): ActionResult {
    const character = this.world.getCharacter(characterId);
    if (!character) {
      return this.failResult(characterId, action, "Character not found");
    }

    const defId = action.buildingDefId;
    if (!defId) {
      return this.failResult(characterId, action, "No building definition specified");
    }

    const def = BUILDING_REGISTRY.get(defId);
    if (!def) {
      return this.failResult(characterId, action, `Unknown building: ${defId}`);
    }

    const plot = this.world.plotManager.getPlotByOwner(characterId);
    if (!plot) {
      return this.failResult(characterId, action, "No plot owned by character");
    }

    const cost = def.levels[0].cost;

    // Check if the plot can afford the building.
    if (!canAfford(plot.storedResources, cost)) {
      return this.failResult(characterId, action, "Insufficient resources");
    }

    const position = action.targetPosition ?? character.position;

    // Place the building.
    const building = this.world.placeBuilding(
      defId,
      characterId,
      plot.id,
      position,
      character.teamColor,
    );

    if (!building) {
      return this.failResult(characterId, action, "Cannot place building at location");
    }

    // Deduct resources.
    plot.storedResources = subtractResources(plot.storedResources, cost);

    // Grant building XP.
    const xpGranted: Record<string, number> = {};
    const buildingSkill = character.skills.get("building");
    if (buildingSkill) {
      grantXP(buildingSkill, BUILD_XP);
      xpGranted["building"] = BUILD_XP;
    } else {
      console.warn(`[ActionExecutor] build: character "${characterId}" has no "building" skill, XP not granted`);
    }

    return {
      characterId,
      type: "build",
      success: true,
      description: action.description,
      buildingPlaced: defId,
      resourcesChanged: this.negateBundle(cost),
      xpGranted,
    };
  }

  // ── Craft ───────────────────────────────────────────────────────────────

  private completeCraft(characterId: string, action: ActiveAction): ActionResult {
    const character = this.world.getCharacter(characterId);
    if (!character) {
      return this.failResult(characterId, action, "Character not found");
    }

    const recipeId = action.recipeId;
    const recipe = recipeId ? RECIPE_REGISTRY.get(recipeId) : undefined;

    if (!recipe) {
      return this.failResult(characterId, action, "No valid recipe");
    }

    const plot = this.world.plotManager.getPlotByOwner(characterId);
    if (!plot) {
      return this.failResult(characterId, action, "No plot owned by character");
    }

    // Check resources.
    if (!canAfford(plot.storedResources, recipe.inputs)) {
      return this.failResult(characterId, action, "Insufficient resources for recipe");
    }

    // Deduct inputs.
    plot.storedResources = subtractResources(plot.storedResources, recipe.inputs);

    // Add outputs.
    plot.storedResources = addResources(plot.storedResources, recipe.outputs);

    // Grant XP.
    const xpGranted: Record<string, number> = {};
    if (recipe.xpGrants) {
      for (const [skillType, xpAmount] of Object.entries(recipe.xpGrants)) {
        const skill = character.skills.get(skillType as SkillType);
        if (skill) {
          grantXP(skill, xpAmount);
          xpGranted[skillType] = xpAmount;
        }
      }
    }

    // Net resource change (outputs - inputs).
    const netChange = subtractResources(recipe.outputs, recipe.inputs);

    return {
      characterId,
      type: "craft",
      success: true,
      description: action.description,
      resourcesChanged: netChange,
      xpGranted,
    };
  }

  // ── Rest ────────────────────────────────────────────────────────────────

  private completeRest(characterId: string, action: ActiveAction): ActionResult {
    const character = this.world.getCharacter(characterId);
    if (!character) {
      return this.failResult(characterId, action, "Character not found");
    }

    const healAmount = Math.floor(character.stats.maxHp * REST_HEAL_FRACTION);
    character.stats.currentHp = Math.min(
      character.stats.maxHp,
      character.stats.currentHp + healAmount,
    );

    return {
      characterId,
      type: "rest",
      success: true,
      description: action.description,
    };
  }

  // ── Fight ───────────────────────────────────────────────────────────────

  private completeFight(characterId: string, action: ActiveAction): ActionResult {
    const character = this.world.getCharacter(characterId);
    if (!character) {
      return this.failResult(characterId, action, "Character not found");
    }

    const defenderId = action.targetEntityId;
    if (!defenderId) {
      return this.failResult(characterId, action, "No target specified");
    }

    const defender = this.world.getCharacter(defenderId);
    if (!defender || !defender.alive) {
      return this.failResult(characterId, action, "Target not found or already defeated");
    }

    // Resolve combat.
    const combatResult = resolveCombat(
      characterId,
      character.stats,
      defenderId,
      defender.stats,
    );

    // Apply damage to defender.
    defender.stats.currentHp -= combatResult.damageDealt;
    if (defender.stats.currentHp <= 0) {
      defender.stats.currentHp = 0;
      defender.alive = false;
    }

    // Grant combat XP.
    const xpGranted: Record<string, number> = {};
    const combatSkill = character.skills.get("combat");
    if (combatSkill) {
      grantXP(combatSkill, COMBAT_XP);
      xpGranted["combat"] = COMBAT_XP;
    } else {
      console.warn(`[ActionExecutor] fight: character "${characterId}" has no "combat" skill, XP not granted`);
    }

    return {
      characterId,
      type: "fight",
      success: true,
      description: action.description,
      combatResult,
      xpGranted,
    };
  }

  // ── Trade ───────────────────────────────────────────────────────────────

  private completeTrade(characterId: string, action: ActiveAction): ActionResult {
    // Trade completion is logged; actual trade logic handled by higher-level systems.
    return {
      characterId,
      type: "trade",
      success: true,
      description: action.description,
    };
  }

  // ── Talk ─────────────────────────────────────────────────────────────────

  private completeTalk(characterId: string, action: ActiveAction): ActionResult {
    // Talk completion is logged; actual conversation handled by cognition pipeline.
    return {
      characterId,
      type: "talk",
      success: true,
      description: action.description,
    };
  }

  // ── Utility ─────────────────────────────────────────────────────────────

  private findNearestResourceNode(
    position: TileCoord,
    targetEntityId?: string,
  ): WorldObject | undefined {
    // If a specific entity is given, try it first.
    if (targetEntityId) {
      const obj = this.world.getWorldObject(targetEntityId);
      if (obj && obj.type === "resource_node" && !obj.depleted) {
        return obj;
      }
    }

    // Search nearby for resource nodes.
    const nearbyIds = this.world.getEntitiesInRadius(position, SEARCH_RADIUS);
    let closest: WorldObject | undefined;
    let closestDist = Infinity;

    for (const id of nearbyIds) {
      const obj = this.world.getWorldObject(id);
      if (!obj || obj.type !== "resource_node" || obj.depleted) continue;

      const dist =
        Math.abs(obj.position.col - position.col) +
        Math.abs(obj.position.row - position.row);
      if (dist < closestDist) {
        closestDist = dist;
        closest = obj;
      }
    }

    return closest;
  }

  private findNearestCraftingBuilding(
    position: TileCoord,
  ): { position: TileCoord; defId: string } | undefined {
    const allBuildings = this.world.getAllBuildings();
    let closest: { position: TileCoord; defId: string } | undefined;
    let closestDist = Infinity;

    for (const building of allBuildings) {
      if (!building.constructed) continue;
      if (!CRAFTING_BUILDING_IDS.has(building.definitionId)) continue;

      const dist =
        Math.abs(building.position.col - position.col) +
        Math.abs(building.position.row - position.row);
      if (dist < closestDist) {
        closestDist = dist;
        closest = { position: building.position, defId: building.definitionId };
      }
    }

    return closest;
  }

  private inferRecipeId(description: string): string | undefined {
    const lower = description.toLowerCase();
    for (const [recipeId, recipe] of RECIPE_REGISTRY) {
      if (lower.includes(recipe.name.toLowerCase()) || lower.includes(recipeId)) {
        return recipeId;
      }
    }
    return undefined;
  }

  private animationForType(type: ActionType): string {
    switch (type) {
      case "move":
        return "walking";
      case "gather":
        return "gathering";
      case "build":
        return "building";
      case "craft":
        return "crafting";
      case "rest":
        return "resting";
      case "fight":
        return "fighting";
      case "trade":
        return "trading";
      case "talk":
        return "talking";
      case "idle":
      default:
        return "idle";
    }
  }

  /** Negate all values in a resource bundle (for showing costs as negative changes). */
  private negateBundle(bundle: ResourceBundle): ResourceBundle {
    const result: ResourceBundle = {};
    for (const [key, val] of Object.entries(bundle)) {
      if (val !== undefined) {
        (result as Record<string, number>)[key] = -val;
      }
    }
    return result;
  }

  private failResult(
    characterId: string,
    action: ActiveAction,
    reason: string,
  ): ActionResult {
    return {
      characterId,
      type: action.type,
      success: false,
      description: `${action.description} (failed: ${reason})`,
    };
  }
}
