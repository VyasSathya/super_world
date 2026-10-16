import type { TerrainType } from "@super-world/shared";
import { TileGrid } from "./maze.js";
import { GameTile } from "./tile.js";

export interface TiledMap {
  width: number;
  height: number;
  layers: Array<{
    name: string;
    data: number[];
    width: number;
    height: number;
  }>;
}

/** Default tile ID to terrain type mapping. Override by passing a custom map. */
export const DEFAULT_TERRAIN_MAPPING: Record<number, TerrainType> = {
  0: "grass",
  1: "grass",
  2: "dirt",
  3: "sand",
  4: "stone",
  5: "water",
  6: "deep_water",
  7: "forest_floor",
  8: "cave",
  9: "road",
};

/** Load a Tiled JSON export into a TileGrid. */
export function loadTiledMap(
  tiledData: TiledMap,
  terrainMapping: Record<number, TerrainType> = DEFAULT_TERRAIN_MAPPING,
): TileGrid {
  const grid = new TileGrid(tiledData.width, tiledData.height);

  const terrainLayer = tiledData.layers.find((l) => l.name === "terrain");
  const collisionLayer = tiledData.layers.find((l) => l.name === "collision");
  const eventsLayer = tiledData.layers.find((l) => l.name === "events");
  const addressLayer = tiledData.layers.find((l) => l.name === "address");

  for (let row = 0; row < tiledData.height; row++) {
    for (let col = 0; col < tiledData.width; col++) {
      const idx = row * tiledData.width + col;
      let terrain: TerrainType = "grass";
      let walkable = true;

      if (terrainLayer) {
        const tileId = terrainLayer.data[idx];
        terrain = terrainMapping[tileId] ?? "grass";
      }

      if (collisionLayer) {
        const collisionId = collisionLayer.data[idx];
        if (collisionId !== 0) {
          walkable = false;
        }
      }

      const tile = new GameTile(terrain, walkable);

      if (eventsLayer) {
        const eventId = eventsLayer.data[idx];
        if (eventId !== 0) {
          tile.addEvent(String(eventId));
        }
      }

      if (addressLayer) {
        const addrId = addressLayer.data[idx];
        if (addrId !== 0) {
          tile.setAddress([String(addrId)]);
        }
      }

      grid.setTile(col, row, tile);
    }
  }

  return grid;
}
