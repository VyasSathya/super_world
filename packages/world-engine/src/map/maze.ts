import type { TerrainType } from "@super-world/shared";
import { GameTile } from "./tile.js";

export class TileGrid {
  readonly width: number;
  readonly height: number;
  private tiles: GameTile[][];

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.tiles = [];
    for (let row = 0; row < height; row++) {
      const rowArr: GameTile[] = [];
      for (let col = 0; col < width; col++) {
        rowArr.push(new GameTile("grass", true));
      }
      this.tiles.push(rowArr);
    }
  }

  getTile(col: number, row: number): GameTile | null {
    if (!this.isInBounds(col, row)) return null;
    return this.tiles[row][col];
  }

  setTile(col: number, row: number, tile: GameTile): void {
    if (!this.isInBounds(col, row)) return;
    this.tiles[row][col] = tile;
  }

  isWalkable(col: number, row: number): boolean {
    if (!this.isInBounds(col, row)) return false;
    return this.tiles[row][col].walkable;
  }

  isInBounds(col: number, row: number): boolean {
    return col >= 0 && col < this.width && row >= 0 && row < this.height;
  }

  loadFromFlatData(data: { terrain: TerrainType; walkable: boolean }[]): void {
    for (let i = 0; i < data.length && i < this.width * this.height; i++) {
      const row = Math.floor(i / this.width);
      const col = i % this.width;
      const entry = data[i];
      this.tiles[row][col].terrain = entry.terrain;
      this.tiles[row][col].walkable = entry.walkable;
    }
  }
}
