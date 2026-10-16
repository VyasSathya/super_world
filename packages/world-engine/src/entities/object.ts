import type { TileCoord, ResourceType } from "@super-world/shared";

export type WorldObjectType = "resource_node" | "furniture" | "interactable" | "decoration";

export interface WorldObject {
  id: string;
  type: WorldObjectType;
  name: string;
  position: TileCoord;
  blocking: boolean;
  spriteId: string;

  // Resource node properties
  resourceType?: ResourceType;
  resourceAmount?: number;
  maxResourceAmount?: number;
  depleted?: boolean;
  respawnTicksRemaining?: number;

  // Interaction
  interactionType?: string;
}

/** Create a resource node (tree, rock, mine). */
export function createResourceNode(
  id: string,
  name: string,
  position: TileCoord,
  resourceType: ResourceType,
  amount: number,
  spriteId: string,
): WorldObject {
  return {
    id,
    type: "resource_node",
    name,
    position: { col: position.col, row: position.row },
    blocking: true,
    spriteId,
    resourceType,
    resourceAmount: amount,
    maxResourceAmount: amount,
    depleted: false,
    respawnTicksRemaining: 0,
  };
}
