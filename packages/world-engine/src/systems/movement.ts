import type { TileCoord } from "@super-world/shared";
import type { Character } from "../entities/character.js";
import type { TileGrid } from "../map/maze.js";

/** Tick movement for all characters with active paths. */
export function tickMovement(
  characters: Map<string, Character>,
  grid: TileGrid,
): Array<{ characterId: string; from: TileCoord; to: TileCoord }> {
  const moves: Array<{ characterId: string; from: TileCoord; to: TileCoord }> = [];

  for (const character of characters.values()) {
    if (!character.alive || !character.hasPath()) continue;

    const nextTile = character.getNextPathTile();
    if (!nextTile) continue;

    // Check if the target tile is walkable
    if (!grid.isWalkable(nextTile.col, nextTile.row)) {
      character.clearPath();
      continue;
    }

    const from = { col: character.position.col, row: character.position.row };
    character.position.col = nextTile.col;
    character.position.row = nextTile.row;
    character.advancePath();

    moves.push({
      characterId: character.id,
      from,
      to: { col: nextTile.col, row: nextTile.row },
    });
  }

  return moves;
}
