import type { AgentPlan, TileCoord } from "@super-world/shared";

export interface ExecutionContext {
  currentPlan: AgentPlan | null;
  position: TileCoord;
  /** Find path to target. */
  findPath: (target: TileCoord) => TileCoord[];
  /** Resolve address to tile coordinate. */
  resolveAddress: (address: string) => TileCoord | null;
}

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

/** Map keywords in plan descriptions to action types. */
const ACTION_KEYWORDS: Array<{ keywords: string[]; action: ActionType }> = [
  { keywords: ["build", "construct", "place"], action: "build" },
  { keywords: ["gather", "collect", "mine", "harvest", "chop"], action: "gather" },
  { keywords: ["craft", "create", "make", "forge"], action: "craft" },
  { keywords: ["trade", "buy", "sell", "shop", "market"], action: "trade" },
  { keywords: ["talk", "chat", "speak", "converse", "greet"], action: "talk" },
  { keywords: ["fight", "attack", "defend", "battle", "combat"], action: "fight" },
  { keywords: ["rest", "sleep", "nap", "relax"], action: "rest" },
  { keywords: ["walk", "go", "move", "travel", "head", "visit", "explore"], action: "move" },
];

function inferActionType(description: string): ActionType {
  const lower = description.toLowerCase();
  for (const { keywords, action } of ACTION_KEYWORDS) {
    if (keywords.some((kw) => lower.includes(kw))) {
      return action;
    }
  }
  return "idle";
}

/** Convert current plan step to concrete action. */
export function decideAction(ctx: ExecutionContext): AgentAction {
  if (!ctx.currentPlan) {
    return { type: "idle", description: "No current plan" };
  }

  const plan = ctx.currentPlan;
  const actionType = inferActionType(plan.description);

  // Resolve target position from plan
  let targetPosition: TileCoord | undefined;
  let path: TileCoord[] | undefined;

  if (plan.tileTarget) {
    targetPosition = plan.tileTarget;
  } else if (plan.locationTarget) {
    const resolved = ctx.resolveAddress(plan.locationTarget);
    if (resolved) {
      targetPosition = resolved;
    }
  }

  // If we have a target and need to move, compute path
  if (targetPosition) {
    const atTarget =
      ctx.position.col === targetPosition.col &&
      ctx.position.row === targetPosition.row;

    if (!atTarget && (actionType === "move" || actionType !== "idle")) {
      path = ctx.findPath(targetPosition);
    }
  }

  return {
    type: actionType,
    targetPosition,
    path,
    description: plan.description,
  };
}
