import { describe, it, expect } from "vitest";
import { TileGrid } from "../map/maze.js";
import { GameTile } from "../map/tile.js";
import { findPath } from "../map/pathfinder.js";

describe("findPath", () => {
  it("finds a straight-line path on an open grid", () => {
    const grid = new TileGrid(10, 10);
    const path = findPath(grid, { col: 0, row: 0 }, { col: 4, row: 0 });
    expect(path.length).toBe(5);
    expect(path[0]).toEqual({ col: 0, row: 0 });
    expect(path[4]).toEqual({ col: 4, row: 0 });
  });

  it("finds a path around an obstacle", () => {
    const grid = new TileGrid(10, 10);
    // Wall across row 2, columns 1-3
    for (let c = 1; c <= 3; c++) {
      grid.setTile(c, 2, new GameTile("stone", false));
    }
    const path = findPath(grid, { col: 2, row: 0 }, { col: 2, row: 4 });
    expect(path.length).toBeGreaterThan(0);
    expect(path[0]).toEqual({ col: 2, row: 0 });
    expect(path[path.length - 1]).toEqual({ col: 2, row: 4 });
    // Verify path doesn't go through wall
    for (const tile of path) {
      expect(grid.isWalkable(tile.col, tile.row)).toBe(true);
    }
  });

  it("returns empty array when no path exists", () => {
    const grid = new TileGrid(5, 5);
    // Wall off the destination completely
    for (let c = 0; c < 5; c++) {
      grid.setTile(c, 2, new GameTile("stone", false));
    }
    const path = findPath(grid, { col: 0, row: 0 }, { col: 0, row: 4 });
    expect(path).toEqual([]);
  });

  it("returns single-node path when start equals end", () => {
    const grid = new TileGrid(5, 5);
    const path = findPath(grid, { col: 2, row: 2 }, { col: 2, row: 2 });
    expect(path).toEqual([{ col: 2, row: 2 }]);
  });

  it("returns empty array for out-of-bounds start", () => {
    const grid = new TileGrid(5, 5);
    const path = findPath(grid, { col: -1, row: 0 }, { col: 2, row: 2 });
    expect(path).toEqual([]);
  });

  it("returns empty array for out-of-bounds end", () => {
    const grid = new TileGrid(5, 5);
    const path = findPath(grid, { col: 0, row: 0 }, { col: 10, row: 10 });
    expect(path).toEqual([]);
  });

  it("returns empty array when destination is not walkable", () => {
    const grid = new TileGrid(5, 5);
    grid.setTile(3, 3, new GameTile("water", false));
    const path = findPath(grid, { col: 0, row: 0 }, { col: 3, row: 3 });
    expect(path).toEqual([]);
  });
});
