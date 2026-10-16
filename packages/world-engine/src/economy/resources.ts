import type { ResourceBundle, ResourceType } from "@super-world/shared";

const ALL_RESOURCE_TYPES: ResourceType[] = [
  "coin", "essence", "arcana", "stardust", "wood", "stone", "metal", "food",
];

export function emptyBundle(): ResourceBundle {
  return {};
}

export function addResources(a: ResourceBundle, b: ResourceBundle): ResourceBundle {
  const result: ResourceBundle = { ...a };
  for (const key of ALL_RESOURCE_TYPES) {
    const bVal = b[key];
    if (bVal !== undefined) {
      result[key] = (result[key] ?? 0) + bVal;
    }
  }
  return result;
}

export function subtractResources(a: ResourceBundle, b: ResourceBundle): ResourceBundle {
  const result: ResourceBundle = { ...a };
  for (const key of ALL_RESOURCE_TYPES) {
    const bVal = b[key];
    if (bVal !== undefined) {
      result[key] = (result[key] ?? 0) - bVal;
    }
  }
  return result;
}

export function canAfford(have: ResourceBundle, cost: ResourceBundle): boolean {
  for (const key of ALL_RESOURCE_TYPES) {
    const costVal = cost[key];
    if (costVal !== undefined && costVal > 0) {
      const haveVal = have[key] ?? 0;
      if (haveVal < costVal) return false;
    }
  }
  return true;
}

export function clampToStorage(resources: ResourceBundle, capacity: ResourceBundle): ResourceBundle {
  const result: ResourceBundle = {};
  for (const key of ALL_RESOURCE_TYPES) {
    const val = resources[key];
    if (val === undefined) continue;
    const cap = capacity[key];
    if (cap !== undefined) {
      result[key] = Math.min(val, cap);
    } else {
      result[key] = val;
    }
  }
  return result;
}

export function bundleTotal(bundle: ResourceBundle): number {
  let total = 0;
  for (const key of ALL_RESOURCE_TYPES) {
    const val = bundle[key];
    if (val !== undefined) total += val;
  }
  return total;
}
