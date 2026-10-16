import type { Recipe, ResourceBundle } from "@super-world/shared";
import { canAfford, subtractResources } from "./resources.js";

export const RECIPE_REGISTRY: Map<string, Recipe> = new Map();

// Register default recipes
RECIPE_REGISTRY.set("planks", {
  id: "planks",
  name: "Planks",
  description: "Process raw wood into usable planks.",
  inputs: { wood: 4 },
  outputs: { wood: 6 },
  craftTimeTicks: 40,
  requiredBuildingId: "workshop",
  xpGrants: { woodcutting: 10 },
});

RECIPE_REGISTRY.set("bricks", {
  id: "bricks",
  name: "Bricks",
  description: "Fire stone into sturdy bricks.",
  inputs: { stone: 4 },
  outputs: { stone: 6 },
  craftTimeTicks: 60,
  requiredBuildingId: "workshop",
  xpGrants: { mining: 10 },
});

RECIPE_REGISTRY.set("tools", {
  id: "tools",
  name: "Tools",
  description: "Forge metal and wood into useful tools.",
  inputs: { metal: 3, wood: 2 },
  outputs: { metal: 5 },
  craftTimeTicks: 80,
  requiredBuildingId: "forge",
  requiredSkills: { smithing: 2 },
  xpGrants: { smithing: 20 },
});

RECIPE_REGISTRY.set("meals", {
  id: "meals",
  name: "Meals",
  description: "Cook raw food into nourishing meals.",
  inputs: { food: 3 },
  outputs: { food: 5 },
  craftTimeTicks: 30,
  requiredBuildingId: "kitchen",
  xpGrants: { cooking: 10 },
});

export interface CraftResult {
  success: boolean;
  outputs: ResourceBundle;
  xpGrants: Record<string, number>;
  error?: string;
}

export function executeCraft(
  recipe: Recipe,
  availableResources: ResourceBundle,
  skills: Map<string, { level: number }>,
): CraftResult {
  // Check skill requirements
  if (recipe.requiredSkills) {
    for (const [skillType, requiredLevel] of Object.entries(recipe.requiredSkills)) {
      const skill = skills.get(skillType);
      if (!skill || skill.level < requiredLevel) {
        return {
          success: false,
          outputs: {},
          xpGrants: {},
          error: `Requires ${skillType} level ${requiredLevel}`,
        };
      }
    }
  }

  // Check resources
  if (!canAfford(availableResources, recipe.inputs)) {
    return {
      success: false,
      outputs: {},
      xpGrants: {},
      error: "Insufficient resources",
    };
  }

  // Deduct inputs (mutate the bundle since caller passes their resources)
  const remaining = subtractResources(availableResources, recipe.inputs);
  // Copy remaining back to available
  for (const key of Object.keys(availableResources) as Array<keyof ResourceBundle>) {
    delete availableResources[key];
  }
  for (const [key, val] of Object.entries(remaining)) {
    (availableResources as Record<string, number>)[key] = val as number;
  }

  return {
    success: true,
    outputs: { ...recipe.outputs },
    xpGrants: recipe.xpGrants ? { ...recipe.xpGrants } : {},
  };
}
