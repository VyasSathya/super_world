import { describe, it, expect } from "vitest";
import type { BuildingInstance, Plot, BuildingDefinition } from "@super-world/shared";
import { tickProduction } from "../base/production.js";
import { BUILDING_REGISTRY } from "../base/building.js";

function makePlot(buildingIds: string[]): Plot {
  return {
    id: "plot_test",
    ownerId: "owner1",
    origin: { col: 0, row: 0 },
    width: 16,
    height: 16,
    buildingIds,
    defenseScore: 0,
    storageCapacity: { food: 500, wood: 500, stone: 500, metal: 500 },
    storedResources: {},
  };
}

function makeFarm(id: string, constructed: boolean, startTick?: number): BuildingInstance {
  return {
    id,
    definitionId: "farm",
    ownerId: "owner1",
    plotId: "plot_test",
    position: { col: 0, row: 0 },
    level: 1,
    hitPoints: 100,
    constructionProgress: constructed ? 1.0 : 0.5,
    constructed,
    teamColor: "blue",
    productionStartTick: startTick,
  };
}

describe("tickProduction", () => {
  const buildingDefs = new Map<string, BuildingDefinition>(BUILDING_REGISTRY);

  it("produces resources after a full cycle", () => {
    // farm level 1: productionCycleTicks = 200
    const farm = makeFarm("f1", true, 0);
    const buildings = new Map([["f1", farm]]);
    const plots = new Map([["plot_test", makePlot(["f1"])]]);

    // Tick at 200 (enough for one cycle)
    const produced = tickProduction(buildings, plots, buildingDefs, 200);
    expect(produced.has("plot_test")).toBe(true);
    const resources = produced.get("plot_test")!;
    expect(resources.food).toBe(5); // farm level 1 produces 5 food
  });

  it("does not produce before cycle is complete", () => {
    const farm = makeFarm("f1", true, 0);
    const buildings = new Map([["f1", farm]]);
    const plots = new Map([["plot_test", makePlot(["f1"])]]);

    const produced = tickProduction(buildings, plots, buildingDefs, 100);
    expect(produced.has("plot_test")).toBe(false);
  });

  it("clamps production to storage capacity", () => {
    const farm = makeFarm("f1", true, 0);
    const buildings = new Map([["f1", farm]]);
    const plot = makePlot(["f1"]);
    plot.storageCapacity = { food: 3 }; // Only 3 food capacity
    const plots = new Map([["plot_test", plot]]);

    const produced = tickProduction(buildings, plots, buildingDefs, 200);
    expect(produced.get("plot_test")?.food).toBe(3); // clamped to capacity
    expect(plot.storedResources.food).toBe(3);
  });

  it("does not produce from unconstructed buildings", () => {
    const farm = makeFarm("f1", false, 0);
    const buildings = new Map([["f1", farm]]);
    const plots = new Map([["plot_test", makePlot(["f1"])]]);

    const produced = tickProduction(buildings, plots, buildingDefs, 200);
    expect(produced.has("plot_test")).toBe(false);
  });
});
