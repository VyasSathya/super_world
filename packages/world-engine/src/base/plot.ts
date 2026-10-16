import type { Plot, TileCoord, BuildingDefinition, BuildingInstance } from "@super-world/shared";
import {
  PLOT_INITIAL_WIDTH,
  PLOT_INITIAL_HEIGHT,
  PLOT_MAX_WIDTH,
  PLOT_MAX_HEIGHT,
} from "@super-world/shared";

let plotCounter = 0;

export class PlotManager {
  private plots: Map<string, Plot> = new Map();

  createPlot(ownerId: string, origin: TileCoord): Plot {
    plotCounter++;
    const plot: Plot = {
      id: `plot_${plotCounter}`,
      ownerId,
      origin: { col: origin.col, row: origin.row },
      width: PLOT_INITIAL_WIDTH,
      height: PLOT_INITIAL_HEIGHT,
      buildingIds: [],
      defenseScore: 0,
      storageCapacity: { wood: 50, stone: 50, metal: 20, food: 50 },
      storedResources: {},
    };
    this.plots.set(plot.id, plot);
    return plot;
  }

  getPlot(id: string): Plot | undefined {
    return this.plots.get(id);
  }

  getPlotByOwner(ownerId: string): Plot | undefined {
    for (const plot of this.plots.values()) {
      if (plot.ownerId === ownerId) return plot;
    }
    return undefined;
  }

  expandPlot(plotId: string, newWidth: number, newHeight: number): boolean {
    const plot = this.plots.get(plotId);
    if (!plot) return false;
    if (newWidth > PLOT_MAX_WIDTH || newHeight > PLOT_MAX_HEIGHT) return false;
    if (newWidth < plot.width || newHeight < plot.height) return false;
    plot.width = newWidth;
    plot.height = newHeight;
    return true;
  }

  canPlaceBuilding(
    plotId: string,
    position: TileCoord,
    buildingDef: BuildingDefinition,
    existingBuildings?: Map<string, BuildingInstance>,
    buildingDefs?: Map<string, BuildingDefinition>,
  ): boolean {
    const plot = this.plots.get(plotId);
    if (!plot) return false;

    // Check building is within plot bounds (position is world coords)
    const relCol = position.col - plot.origin.col;
    const relRow = position.row - plot.origin.row;

    if (relCol < 0 || relRow < 0) return false;
    if (relCol + buildingDef.size.width > plot.width) return false;
    if (relRow + buildingDef.size.height > plot.height) return false;

    // Check for overlaps with existing buildings
    if (existingBuildings && buildingDefs) {
      for (const buildingId of plot.buildingIds) {
        const building = existingBuildings.get(buildingId);
        if (!building) continue;
        const existingDef = buildingDefs.get(building.definitionId);
        if (!existingDef) continue;

        // Check bounding box overlap
        const aLeft = position.col;
        const aRight = position.col + buildingDef.size.width;
        const aTop = position.row;
        const aBottom = position.row + buildingDef.size.height;

        const bLeft = building.position.col;
        const bRight = building.position.col + existingDef.size.width;
        const bTop = building.position.row;
        const bBottom = building.position.row + existingDef.size.height;

        if (aLeft < bRight && aRight > bLeft && aTop < bBottom && aBottom > bTop) {
          return false; // Overlap detected
        }
      }
    }

    return true;
  }

  addBuildingToPlot(plotId: string, buildingId: string): void {
    const plot = this.plots.get(plotId);
    if (!plot) return;
    plot.buildingIds.push(buildingId);
  }

  removeBuildingFromPlot(plotId: string, buildingId: string): void {
    const plot = this.plots.get(plotId);
    if (!plot) return;
    const idx = plot.buildingIds.indexOf(buildingId);
    if (idx !== -1) {
      plot.buildingIds.splice(idx, 1);
    }
  }

  getAllPlots(): Plot[] {
    return Array.from(this.plots.values());
  }
}
