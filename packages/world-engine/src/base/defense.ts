import type { BuildingInstance, Plot, BuildingDefinition } from "@super-world/shared";

export interface RaidResult {
  success: boolean;
  damageToBuildings: number;
  resourcesStolen: number;
}

/** Sum defense values of all completed defense buildings on a plot. */
export function calculateDefenseScore(
  plot: Plot,
  buildings: Map<string, BuildingInstance>,
  buildingDefs: Map<string, BuildingDefinition>,
): number {
  let totalDefense = 0;

  for (const buildingId of plot.buildingIds) {
    const building = buildings.get(buildingId);
    if (!building || !building.constructed) continue;

    const def = buildingDefs.get(building.definitionId);
    if (!def) continue;

    const levelDef = def.levels[building.level - 1];
    if (!levelDef) continue;

    totalDefense += levelDef.defenseValue;
  }

  return totalDefense;
}

/** Resolve a raid attempt. */
export function resolveRaid(attackPower: number, defenseScore: number): RaidResult {
  const effectiveness = attackPower / (attackPower + defenseScore);
  const success = effectiveness > 0.5;

  return {
    success,
    damageToBuildings: success ? Math.floor(attackPower * effectiveness * 10) : 0,
    resourcesStolen: success ? Math.floor(attackPower * effectiveness * 5) : 0,
  };
}
