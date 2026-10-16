import type { SpawnPoint } from "@super-world/shared";

/** Tick spawn point cooldowns. Returns IDs of spawn points ready to spawn. */
export function tickSpawning(spawnPoints: SpawnPoint[], currentTick: number): string[] {
  const ready: string[] = [];

  for (const sp of spawnPoints) {
    if (sp.cooldownRemaining > 0) {
      sp.cooldownRemaining--;
      if (sp.cooldownRemaining <= 0) {
        ready.push(sp.id);
      }
    }
  }

  return ready;
}
