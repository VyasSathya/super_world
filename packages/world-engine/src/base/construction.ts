import type { BuildingInstance, Plot } from "@super-world/shared";
import { MAX_CONCURRENT_BUILDS } from "@super-world/shared";
import { BUILDING_REGISTRY } from "./building.js";

/** Advance construction progress for all under-construction buildings. */
export function tickConstruction(
  buildings: Map<string, BuildingInstance>,
  plots: Map<string, Plot>,
  dt: number,
): BuildingInstance[] {
  const completed: BuildingInstance[] = [];

  for (const plot of plots.values()) {
    let activeCount = 0;

    // Count active constructions and advance them
    for (const buildingId of plot.buildingIds) {
      const building = buildings.get(buildingId);
      if (!building || building.constructed) continue;

      if (activeCount >= MAX_CONCURRENT_BUILDS) break;
      activeCount++;

      const def = BUILDING_REGISTRY.get(building.definitionId);
      if (!def) continue;

      const levelDef = def.levels[building.level - 1];
      if (!levelDef) continue;

      const progressPerTick = dt / levelDef.buildTimeTicks;
      building.constructionProgress += progressPerTick;

      if (building.constructionProgress >= 1.0) {
        building.constructionProgress = 1.0;
        building.constructed = true;
        completed.push(building);
      }
    }
  }

  return completed;
}
