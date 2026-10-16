import type { BuildingInstance, Plot, ResourceBundle, BuildingDefinition } from "@super-world/shared";

/** Tick production for all completed production buildings. */
export function tickProduction(
  buildings: Map<string, BuildingInstance>,
  plots: Map<string, Plot>,
  buildingDefs: Map<string, BuildingDefinition>,
  currentTick: number,
): Map<string, ResourceBundle> {
  const produced = new Map<string, ResourceBundle>();

  for (const plot of plots.values()) {
    let plotResources: ResourceBundle = {};

    for (const buildingId of plot.buildingIds) {
      const building = buildings.get(buildingId);
      if (!building || !building.constructed) continue;

      const def = buildingDefs.get(building.definitionId);
      if (!def || def.category !== "production") continue;

      const levelDef = def.levels[building.level - 1];
      if (!levelDef || !levelDef.productionPerCycle || !levelDef.productionCycleTicks) continue;

      // Initialize production start tick if not set
      if (building.productionStartTick === undefined) {
        building.productionStartTick = currentTick;
        continue;
      }

      const elapsed = currentTick - building.productionStartTick;
      if (elapsed < levelDef.productionCycleTicks) continue;

      // Produce resources
      for (const [resource, amount] of Object.entries(levelDef.productionPerCycle)) {
        if (amount === undefined) continue;
        const key = resource as keyof ResourceBundle;
        plotResources[key] = (plotResources[key] ?? 0) + amount;
      }

      // Reset production cycle
      building.productionStartTick = currentTick;
    }

    // Clamp to storage capacity and add to stored
    if (Object.keys(plotResources).length > 0) {
      for (const [resource, amount] of Object.entries(plotResources)) {
        if (amount === undefined) continue;
        const key = resource as keyof ResourceBundle;
        const currentStored = plot.storedResources[key] ?? 0;
        const capacity = plot.storageCapacity[key] ?? 0;
        const canStore = Math.max(0, capacity - currentStored);
        const stored = Math.min(amount, canStore);
        if (stored > 0) {
          plot.storedResources[key] = currentStored + stored;
        }
        plotResources[key] = stored;
      }
      produced.set(plot.id, plotResources);
    }
  }

  return produced;
}
