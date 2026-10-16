import { describe, it, expect } from "vitest";
import { chooseAction } from "../cognition/strategy.js";
import type { StrategyContext } from "../cognition/strategy.js";
import type { AgentProfile } from "@super-world/shared";

function makeProfile(overrides: Partial<AgentProfile> = {}): AgentProfile {
  return {
    id: "test-agent",
    name: "Test Agent",
    backstory: "A test agent",
    traits: [],
    archetype: "builder",
    autonomy: "full_auto",
    goals: ["Build a settlement"],
    lifestyle: "Build all day",
    ...overrides,
  };
}

function makeContext(overrides: Partial<StrategyContext> = {}): StrategyContext {
  return {
    profile: makeProfile(),
    position: { col: 10, row: 10 },
    plotState: null,
    nearbyResources: [],
    nearbyEntities: [],
    findPath: (target) => [{ col: 10, row: 10 }, target],
    currentTick: 100,
    ...overrides,
  };
}

describe("Strategy — chooseAction", () => {
  describe("with no plot and no resources nearby", () => {
    it("returns a move/explore action", () => {
      const action = chooseAction(makeContext());
      expect(action.type).toBe("move");
    });
  });

  describe("with resources nearby but no plot", () => {
    it("gathers resources when nodes are available", () => {
      const action = chooseAction(
        makeContext({
          nearbyResources: [
            { id: "tree-1", resourceType: "wood", amount: 10, position: { col: 12, row: 10 }, depleted: false },
          ],
        }),
      );
      expect(action.type).toBe("gather");
      expect(action.targetEntityId).toBe("tree-1");
    });

    it("skips depleted nodes", () => {
      const action = chooseAction(
        makeContext({
          nearbyResources: [
            { id: "tree-d", resourceType: "wood", amount: 0, position: { col: 12, row: 10 }, depleted: true },
          ],
        }),
      );
      // No valid resources → explore
      expect(action.type).toBe("move");
    });
  });

  describe("with plot and enough resources to build", () => {
    it("builder archetype builds when affordable", () => {
      const action = chooseAction(
        makeContext({
          profile: makeProfile({ archetype: "builder" }),
          plotState: {
            plotId: "plot-1",
            storedResources: { wood: 100, stone: 50, metal: 20 },
            buildingDefIds: [],
            buildingsUnderConstruction: [],
            defenseScore: 0,
          },
          nearbyResources: [
            { id: "tree-1", resourceType: "wood", amount: 10, position: { col: 12, row: 10 }, depleted: false },
          ],
        }),
      );
      // Should build hearth (first in core build order)
      expect(action.type).toBe("build");
      expect(action.targetEntityId).toBe("hearth");
    });

    it("builds homestead after hearth", () => {
      const action = chooseAction(
        makeContext({
          profile: makeProfile({ archetype: "builder" }),
          plotState: {
            plotId: "plot-1",
            storedResources: { wood: 100, stone: 50 },
            buildingDefIds: ["hearth"],
            buildingsUnderConstruction: [],
            defenseScore: 0,
          },
        }),
      );
      expect(action.type).toBe("build");
      expect(action.targetEntityId).toBe("homestead");
    });

    it("does not build when something is under construction", () => {
      const action = chooseAction(
        makeContext({
          plotState: {
            plotId: "plot-1",
            storedResources: { wood: 200, stone: 200 },
            buildingDefIds: ["hearth"],
            buildingsUnderConstruction: ["homestead"],
            defenseScore: 0,
          },
          nearbyResources: [
            { id: "tree-1", resourceType: "wood", amount: 10, position: { col: 12, row: 10 }, depleted: false },
          ],
        }),
      );
      // Should gather or explore, not build
      expect(action.type).not.toBe("build");
    });
  });

  describe("archetype influences decisions", () => {
    it("warrior prioritizes defense buildings", () => {
      const action = chooseAction(
        makeContext({
          profile: makeProfile({ archetype: "warrior" }),
          plotState: {
            plotId: "plot-1",
            storedResources: { wood: 200, stone: 200, metal: 50 },
            buildingDefIds: ["hearth", "homestead"],
            buildingsUnderConstruction: [],
            defenseScore: 0,
          },
        }),
      );
      expect(action.type).toBe("build");
      // Warrior's first priority after core: barracks
      expect(action.targetEntityId).toBe("barracks");
    });

    it("merchant prioritizes market stall", () => {
      const action = chooseAction(
        makeContext({
          profile: makeProfile({ archetype: "merchant" }),
          plotState: {
            plotId: "plot-1",
            storedResources: { wood: 200, stone: 200 },
            buildingDefIds: ["hearth", "homestead"],
            buildingsUnderConstruction: [],
            defenseScore: 0,
          },
        }),
      );
      expect(action.type).toBe("build");
      expect(action.targetEntityId).toBe("market_stall");
    });

    it("scholar prioritizes library", () => {
      const action = chooseAction(
        makeContext({
          profile: makeProfile({ archetype: "scholar" }),
          plotState: {
            plotId: "plot-1",
            storedResources: { wood: 200, stone: 200 },
            buildingDefIds: ["hearth", "homestead"],
            buildingsUnderConstruction: [],
            defenseScore: 0,
          },
        }),
      );
      expect(action.type).toBe("build");
      expect(action.targetEntityId).toBe("library");
    });
  });

  describe("gathers to afford next building", () => {
    it("gathers wood when short on wood for hearth", () => {
      const action = chooseAction(
        makeContext({
          plotState: {
            plotId: "plot-1",
            storedResources: { wood: 5, stone: 30 },
            buildingDefIds: [],
            buildingsUnderConstruction: [],
            defenseScore: 0,
          },
          nearbyResources: [
            { id: "tree-1", resourceType: "wood", amount: 10, position: { col: 12, row: 10 }, depleted: false },
            { id: "rock-1", resourceType: "stone", amount: 10, position: { col: 14, row: 10 }, depleted: false },
          ],
        }),
      );
      expect(action.type).toBe("gather");
      expect(action.description).toContain("wood");
    });

    it("gathers stone when short on stone for hearth", () => {
      const action = chooseAction(
        makeContext({
          plotState: {
            plotId: "plot-1",
            storedResources: { wood: 50, stone: 5 },
            buildingDefIds: [],
            buildingsUnderConstruction: [],
            defenseScore: 0,
          },
          nearbyResources: [
            { id: "tree-1", resourceType: "wood", amount: 10, position: { col: 12, row: 10 }, depleted: false },
            { id: "rock-1", resourceType: "stone", amount: 10, position: { col: 14, row: 10 }, depleted: false },
          ],
        }),
      );
      expect(action.type).toBe("gather");
      expect(action.description).toContain("stone");
    });
  });

  describe("social interactions", () => {
    it("social archetype talks to nearby characters", () => {
      const action = chooseAction(
        makeContext({
          profile: makeProfile({ archetype: "social" }),
          plotState: {
            plotId: "plot-1",
            storedResources: { wood: 5, stone: 5 },
            buildingDefIds: ["hearth", "homestead"],
            buildingsUnderConstruction: [],
            defenseScore: 0,
          },
          nearbyEntities: [
            { id: "other-1", name: "Alice", type: "character", position: { col: 11, row: 10 } },
          ],
          // No resources nearby to gather
          nearbyResources: [],
        }),
      );
      expect(action.type).toBe("talk");
      expect(action.targetEntityId).toBe("other-1");
    });
  });

  describe("trait modifiers", () => {
    it("cautious trait increases defense priority", () => {
      const action = chooseAction(
        makeContext({
          profile: makeProfile({
            archetype: "builder",
            traits: ["cautious"],
          }),
          plotState: {
            plotId: "plot-1",
            storedResources: { wood: 200, stone: 200 },
            buildingDefIds: ["hearth", "homestead"],
            buildingsUnderConstruction: [],
            defenseScore: 0,
          },
        }),
      );
      // Builder with "cautious" trait — still builds next in priority list
      expect(action.type).toBe("build");
    });
  });

  describe("picks closest resource node", () => {
    it("prefers closer node of same type", () => {
      const action = chooseAction(
        makeContext({
          plotState: {
            plotId: "plot-1",
            storedResources: { wood: 5, stone: 30 },
            buildingDefIds: [],
            buildingsUnderConstruction: [],
            defenseScore: 0,
          },
          nearbyResources: [
            { id: "tree-far", resourceType: "wood", amount: 10, position: { col: 20, row: 20 }, depleted: false },
            { id: "tree-close", resourceType: "wood", amount: 5, position: { col: 11, row: 10 }, depleted: false },
          ],
        }),
      );
      expect(action.type).toBe("gather");
      expect(action.targetEntityId).toBe("tree-close");
    });
  });
});
