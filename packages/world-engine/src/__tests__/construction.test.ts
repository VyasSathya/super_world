import { describe, it, expect } from "vitest";
import type { BuildingInstance, Plot } from "@super-world/shared";
import { tickConstruction } from "../base/construction.js";

function makePlot(buildingIds: string[]): Plot {
  return {
    id: "plot_test",
    ownerId: "owner1",
    origin: { col: 0, row: 0 },
    width: 16,
    height: 16,
    buildingIds,
    defenseScore: 0,
    storageCapacity: {},
    storedResources: {},
  };
}

function makeBuilding(id: string, defId: string, progress: number = 0): BuildingInstance {
  return {
    id,
    definitionId: defId,
    ownerId: "owner1",
    plotId: "plot_test",
    position: { col: 0, row: 0 },
    level: 1,
    hitPoints: 100,
    constructionProgress: progress,
    constructed: false,
    teamColor: "blue",
  };
}

describe("tickConstruction", () => {
  it("advances construction progress", () => {
    const b = makeBuilding("b1", "homestead");
    const buildings = new Map([["b1", b]]);
    const plots = new Map([["plot_test", makePlot(["b1"])]]);

    tickConstruction(buildings, plots, 1);
    expect(b.constructionProgress).toBeGreaterThan(0);
    expect(b.constructed).toBe(false);
  });

  it("completes construction at 100%", () => {
    // homestead level 1 buildTimeTicks = 100, so 100 ticks of dt=1 should complete
    const b = makeBuilding("b1", "homestead", 0.99);
    const buildings = new Map([["b1", b]]);
    const plots = new Map([["plot_test", makePlot(["b1"])]]);

    const completed = tickConstruction(buildings, plots, 1);
    expect(b.constructionProgress).toBe(1.0);
    expect(b.constructed).toBe(true);
    expect(completed.length).toBe(1);
  });

  it("respects concurrent build limit", () => {
    // MAX_CONCURRENT_BUILDS is 1, so only the first building should advance
    const b1 = makeBuilding("b1", "homestead");
    const b2 = makeBuilding("b2", "farm");
    const buildings = new Map([["b1", b1], ["b2", b2]]);
    const plots = new Map([["plot_test", makePlot(["b1", "b2"])]]);

    tickConstruction(buildings, plots, 1);
    expect(b1.constructionProgress).toBeGreaterThan(0);
    expect(b2.constructionProgress).toBe(0); // not advanced due to limit
  });
});
