import { describe, it, expect, beforeEach } from "vitest";
import { World } from "../world.js";
import { Character } from "../entities/character.js";
import { createResourceNode } from "../entities/object.js";
import { ActionExecutor } from "../systems/action-executor.js";
import type { AgentAction } from "../systems/action-executor.js";

describe("ActionExecutor", () => {
  let world: World;
  let executor: ActionExecutor;
  let hero: Character;

  beforeEach(() => {
    world = new World(32, 32);
    executor = new ActionExecutor(world);
    hero = new Character("hero-1", "Test Hero", { col: 5, row: 5 }, "blue");
    world.addCharacter(hero);

    // Give the hero a plot with resources
    const plot = world.createPlot("hero-1", { col: 0, row: 0 });
    hero.plotId = plot.id;
    plot.storedResources = { wood: 100, stone: 100, metal: 50, food: 50 };
  });

  describe("idle action", () => {
    it("sets animation to idle and does not track an active action", () => {
      executor.setAction("hero-1", {
        type: "idle",
        description: "No current plan",
      });

      expect(hero.animationState).toBe("idle");
      expect(executor.getAction("hero-1")).toBeUndefined();
    });
  });

  describe("move action", () => {
    it("sets walking animation and tracks an approaching action", () => {
      executor.setAction("hero-1", {
        type: "move",
        targetPosition: { col: 10, row: 10 },
        path: [
          { col: 5, row: 5 },
          { col: 6, row: 5 },
          { col: 7, row: 5 },
        ],
        description: "Walk to the forest",
      });

      expect(hero.animationState).toBe("walking");
      const active = executor.getAction("hero-1");
      expect(active).toBeDefined();
      expect(active!.type).toBe("move");
      expect(active!.phase).toBe("approaching");
    });

    it("completes when character arrives at target", () => {
      hero.position = { col: 10, row: 10 };
      executor.setAction("hero-1", {
        type: "move",
        targetPosition: { col: 10, row: 10 },
        description: "Walk here",
      });

      // Already at target, tick should complete
      const results = executor.tick();
      // Move completes in approaching phase (phase changes to complete)
      // Then next tick cleans up
      expect(executor.getAction("hero-1")?.phase).toBe("complete");

      const results2 = executor.tick();
      expect(executor.getAction("hero-1")).toBeUndefined();
      expect(hero.animationState).toBe("idle");
    });
  });

  describe("gather action", () => {
    it("gathers from a resource node and deposits into plot storage", () => {
      const tree = createResourceNode(
        "tree-1",
        "Oak Tree",
        { col: 5, row: 5 },
        "wood",
        10,
        "Tree",
      );
      world.addWorldObject(tree);

      // Character is already at the resource node position
      executor.setAction("hero-1", {
        type: "gather",
        targetEntityId: "tree-1",
        targetPosition: { col: 5, row: 5 },
        description: "Gather wood from tree",
      });

      const active = executor.getAction("hero-1");
      expect(active).toBeDefined();
      expect(active!.type).toBe("gather");
      expect(active!.phase).toBe("executing");

      // Tick until completion
      let results: ReturnType<typeof executor.tick> = [];
      for (let i = 0; i < 100; i++) {
        results = executor.tick();
        if (results.length > 0) break;
      }

      expect(results).toHaveLength(1);
      expect(results[0].type).toBe("gather");
      expect(results[0].success).toBe(true);
      expect(results[0].resourcesChanged).toBeDefined();
      expect(results[0].resourcesChanged!.wood).toBeGreaterThan(0);

      // Resource node should be decremented
      expect(tree.resourceAmount!).toBeLessThan(10);
    });

    it("depletes a resource node when fully gathered", () => {
      const tree = createResourceNode(
        "tree-2",
        "Small Sapling",
        { col: 5, row: 5 },
        "wood",
        1, // Only 1 resource
        "Tree",
      );
      world.addWorldObject(tree);

      executor.setAction("hero-1", {
        type: "gather",
        targetEntityId: "tree-2",
        targetPosition: { col: 5, row: 5 },
        description: "Gather wood",
      });

      // Tick until completion
      for (let i = 0; i < 100; i++) {
        const results = executor.tick();
        if (results.length > 0) break;
      }

      expect(tree.resourceAmount).toBe(0);
      expect(tree.depleted).toBe(true);
    });

    it("grants XP to the relevant skill", () => {
      const tree = createResourceNode(
        "tree-3",
        "Oak",
        { col: 5, row: 5 },
        "wood",
        10,
        "Tree",
      );
      world.addWorldObject(tree);

      const initialXp = hero.skills.get("woodcutting")!.currentXp;

      executor.setAction("hero-1", {
        type: "gather",
        targetEntityId: "tree-3",
        targetPosition: { col: 5, row: 5 },
        description: "Chop wood",
      });

      for (let i = 0; i < 100; i++) {
        const results = executor.tick();
        if (results.length > 0) {
          expect(results[0].xpGranted).toBeDefined();
          expect(results[0].xpGranted!["woodcutting"]).toBeGreaterThan(0);
          break;
        }
      }

      expect(hero.skills.get("woodcutting")!.currentXp).toBeGreaterThan(initialXp);
    });
  });

  describe("build action", () => {
    it("places a building and deducts resources from plot storage", () => {
      const plot = world.plotManager.getPlotByOwner("hero-1")!;
      plot.storedResources = { wood: 200, stone: 200, metal: 100 };

      executor.setAction("hero-1", {
        type: "build",
        targetPosition: { col: 2, row: 2 },
        targetEntityId: "farm",
        description: "Build a farm",
      });

      const active = executor.getAction("hero-1");
      expect(active).toBeDefined();
      expect(active!.type).toBe("build");
      expect(active!.buildingDefId).toBe("farm");

      // Tick until completion
      let results: ReturnType<typeof executor.tick> = [];
      for (let i = 0; i < 500; i++) {
        results = executor.tick();
        if (results.length > 0) break;
      }

      expect(results).toHaveLength(1);
      expect(results[0].type).toBe("build");
      expect(results[0].success).toBe(true);
      expect(results[0].buildingPlaced).toBe("farm");

      // Resources should be deducted (farm costs wood: 20, stone: 10)
      expect(plot.storedResources.wood).toBeLessThan(200);
    });

    it("fails when insufficient resources", () => {
      const plot = world.plotManager.getPlotByOwner("hero-1")!;
      plot.storedResources = { wood: 0, stone: 0 }; // No resources

      executor.setAction("hero-1", {
        type: "build",
        targetPosition: { col: 2, row: 2 },
        targetEntityId: "farm",
        description: "Build a farm",
      });

      let results: ReturnType<typeof executor.tick> = [];
      for (let i = 0; i < 500; i++) {
        results = executor.tick();
        if (results.length > 0) break;
      }

      expect(results).toHaveLength(1);
      expect(results[0].success).toBe(false);
    });

    it("infers building from description keywords", () => {
      executor.setAction("hero-1", {
        type: "build",
        targetPosition: { col: 2, row: 2 },
        description: "Build a watchtower on the perimeter",
      });

      const active = executor.getAction("hero-1");
      expect(active).toBeDefined();
      expect(active!.buildingDefId).toBe("watchtower");
    });
  });

  describe("rest action", () => {
    it("heals the character", () => {
      hero.stats.currentHp = 50;
      hero.stats.maxHp = 100;

      executor.setAction("hero-1", {
        type: "rest",
        targetPosition: { col: 5, row: 5 },
        description: "Take a rest",
      });

      expect(executor.getAction("hero-1")!.type).toBe("rest");
      expect(hero.animationState).toBe("resting");

      // Tick through rest duration (60 ticks)
      let results: ReturnType<typeof executor.tick> = [];
      for (let i = 0; i < 70; i++) {
        results = executor.tick();
        if (results.length > 0) break;
      }

      expect(results).toHaveLength(1);
      expect(results[0].type).toBe("rest");
      expect(results[0].success).toBe(true);

      // Should have healed 25% of maxHp = 25 HP, so 50 + 25 = 75
      expect(hero.stats.currentHp).toBe(75);
    });
  });

  describe("fight action", () => {
    it("resolves combat and applies damage", () => {
      const enemy = new Character("enemy-1", "Goblin", { col: 5, row: 5 }, "red");
      enemy.stats.currentHp = 30;
      enemy.stats.maxHp = 30;
      enemy.stats.defense = 2;
      world.addCharacter(enemy);

      executor.setAction("hero-1", {
        type: "fight",
        targetEntityId: "enemy-1",
        targetPosition: { col: 5, row: 5 },
        description: "Attack the goblin",
      });

      // Should resolve immediately (1 tick) since characters are at same position
      const results = executor.tick();
      expect(results).toHaveLength(1);
      expect(results[0].type).toBe("fight");
      expect(results[0].success).toBe(true);
      expect(results[0].combatResult).toBeDefined();
      expect(results[0].combatResult!.damageDealt).toBeGreaterThan(0);

      // Enemy should have taken damage
      expect(enemy.stats.currentHp).toBeLessThan(30);
    });

    it("kills the enemy when HP reaches 0", () => {
      const weakEnemy = new Character("enemy-2", "Weak Slime", { col: 5, row: 5 }, "red");
      weakEnemy.stats.currentHp = 1;
      weakEnemy.stats.maxHp = 1;
      weakEnemy.stats.defense = 0;
      world.addCharacter(weakEnemy);

      executor.setAction("hero-1", {
        type: "fight",
        targetEntityId: "enemy-2",
        targetPosition: { col: 5, row: 5 },
        description: "Attack the slime",
      });

      executor.tick();

      expect(weakEnemy.stats.currentHp).toBe(0);
      expect(weakEnemy.alive).toBe(false);
    });
  });

  describe("clearAction", () => {
    it("removes the active action for a character", () => {
      executor.setAction("hero-1", {
        type: "rest",
        targetPosition: { col: 5, row: 5 },
        description: "Rest",
      });

      expect(executor.getAction("hero-1")).toBeDefined();
      executor.clearAction("hero-1");
      expect(executor.getAction("hero-1")).toBeUndefined();
    });
  });

  describe("tick with dead character", () => {
    it("removes action for dead characters", () => {
      executor.setAction("hero-1", {
        type: "rest",
        targetPosition: { col: 5, row: 5 },
        description: "Rest",
      });

      hero.alive = false;
      executor.tick();

      expect(executor.getAction("hero-1")).toBeUndefined();
    });
  });

  describe("failure cases (no silent failures)", () => {
    it("rejects gather when no resource node exists nearby", () => {
      // No resource nodes in the world
      executor.setAction("hero-1", {
        type: "gather",
        targetPosition: { col: 5, row: 5 },
        description: "Gather wood",
      });

      // Action should not be set (buildActiveAction returns null)
      expect(executor.getAction("hero-1")).toBeUndefined();
      expect(hero.animationState).toBe("idle");
    });

    it("rejects gather when targeted node is depleted", () => {
      const tree = createResourceNode(
        "tree-depleted",
        "Dead Tree",
        { col: 5, row: 5 },
        "wood",
        0,
        "Tree",
      );
      tree.depleted = true;
      world.addWorldObject(tree);

      executor.setAction("hero-1", {
        type: "gather",
        targetEntityId: "tree-depleted",
        targetPosition: { col: 5, row: 5 },
        description: "Gather wood",
      });

      expect(executor.getAction("hero-1")).toBeUndefined();
    });

    it("rejects build when building definition is unknown", () => {
      executor.setAction("hero-1", {
        type: "build",
        targetEntityId: "nonexistent_building_type",
        targetPosition: { col: 2, row: 2 },
        description: "Build something impossible",
      });

      expect(executor.getAction("hero-1")).toBeUndefined();
    });

    it("rejects build when description has no recognizable building keyword", () => {
      executor.setAction("hero-1", {
        type: "build",
        targetPosition: { col: 2, row: 2 },
        description: "Build something vague and undefined",
      });

      expect(executor.getAction("hero-1")).toBeUndefined();
    });

    it("rejects craft when no recipe can be determined", () => {
      executor.setAction("hero-1", {
        type: "craft",
        targetPosition: { col: 5, row: 5 },
        description: "Craft something mysterious",
      });

      expect(executor.getAction("hero-1")).toBeUndefined();
    });

    it("rejects fight when no target entity specified", () => {
      executor.setAction("hero-1", {
        type: "fight",
        targetPosition: { col: 5, row: 5 },
        description: "Fight the air",
      });

      expect(executor.getAction("hero-1")).toBeUndefined();
    });

    it("rejects fight when target is dead", () => {
      const deadEnemy = new Character("dead-1", "Ghost", { col: 5, row: 5 }, "red");
      deadEnemy.alive = false;
      world.addCharacter(deadEnemy);

      executor.setAction("hero-1", {
        type: "fight",
        targetEntityId: "dead-1",
        targetPosition: { col: 5, row: 5 },
        description: "Fight a ghost",
      });

      expect(executor.getAction("hero-1")).toBeUndefined();
    });

    it("rejects setAction for nonexistent character", () => {
      executor.setAction("nobody", {
        type: "move",
        targetPosition: { col: 10, row: 10 },
        description: "Walk",
      });

      expect(executor.getAction("nobody")).toBeUndefined();
    });

    it("gather fails with explicit error when character has no plot", () => {
      // Remove the plot by creating a new world without it
      const world2 = new World(32, 32);
      const executor2 = new ActionExecutor(world2);
      const plotless = new Character("plotless-1", "Nomad", { col: 5, row: 5 }, "blue");
      world2.addCharacter(plotless);

      const tree = createResourceNode(
        "tree-plotless",
        "Oak",
        { col: 5, row: 5 },
        "wood",
        10,
        "Tree",
      );
      world2.addWorldObject(tree);

      executor2.setAction("plotless-1", {
        type: "gather",
        targetEntityId: "tree-plotless",
        targetPosition: { col: 5, row: 5 },
        description: "Gather wood",
      });

      // Action should be set (node exists)
      expect(executor2.getAction("plotless-1")).toBeDefined();

      // Tick through execution
      let results: ReturnType<typeof executor2.tick> = [];
      for (let i = 0; i < 100; i++) {
        results = executor2.tick();
        if (results.length > 0) break;
      }

      // Should fail with explicit message
      expect(results).toHaveLength(1);
      expect(results[0].success).toBe(false);
      expect(results[0].description).toContain("No plot owned");
    });
  });
});
