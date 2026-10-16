import type { BuildingInstance, Plot, BuildingDefinition } from "@super-world/shared";
import { ADJACENCY_BONUSES } from "@super-world/shared";

export interface AdjacencyBonus {
  buildingA: string;
  buildingB: string;
  bonusType: string;
  bonusMultiplier: number;
}

/** Check if two building bounding boxes are within 1 tile of each other. */
function areAdjacent(
  posA: { col: number; row: number },
  sizeA: { width: number; height: number },
  posB: { col: number; row: number },
  sizeB: { width: number; height: number },
): boolean {
  // Expand A's bounding box by 1 tile in each direction
  const aLeft = posA.col - 1;
  const aRight = posA.col + sizeA.width + 1;
  const aTop = posA.row - 1;
  const aBottom = posA.row + sizeA.height + 1;

  const bLeft = posB.col;
  const bRight = posB.col + sizeB.width;
  const bTop = posB.row;
  const bBottom = posB.row + sizeB.height;

  // Check if expanded A overlaps with B
  return aLeft < bRight && aRight > bLeft && aTop < bBottom && aBottom > bTop;
}

/** Calculate all adjacency bonuses for buildings on a plot. */
export function calculateAdjacencyBonuses(
  plot: Plot,
  buildings: Map<string, BuildingInstance>,
  buildingDefs: Map<string, BuildingDefinition>,
): AdjacencyBonus[] {
  const bonuses: AdjacencyBonus[] = [];
  const plotBuildings: Array<{ instance: BuildingInstance; def: BuildingDefinition }> = [];

  for (const buildingId of plot.buildingIds) {
    const instance = buildings.get(buildingId);
    if (!instance || !instance.constructed) continue;
    const def = buildingDefs.get(instance.definitionId);
    if (!def) continue;
    plotBuildings.push({ instance, def });
  }

  // Check each pair of buildings
  for (let i = 0; i < plotBuildings.length; i++) {
    for (let j = i + 1; j < plotBuildings.length; j++) {
      const a = plotBuildings[i];
      const b = plotBuildings[j];

      if (!areAdjacent(a.instance.position, a.def.size, b.instance.position, b.def.size)) {
        continue;
      }

      // Check against bonus definitions
      for (const bonusDef of ADJACENCY_BONUSES) {
        const match =
          (a.def.id === bonusDef.buildingA && b.def.id === bonusDef.buildingB) ||
          (a.def.id === bonusDef.buildingB && b.def.id === bonusDef.buildingA);

        if (match) {
          bonuses.push({
            buildingA: a.instance.id,
            buildingB: b.instance.id,
            bonusType: bonusDef.bonusType,
            bonusMultiplier: bonusDef.bonusMultiplier,
          });
        }
      }
    }
  }

  return bonuses;
}
