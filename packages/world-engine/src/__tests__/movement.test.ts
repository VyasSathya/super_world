import { describe, it, expect } from "vitest";
import { TileGrid } from "../map/maze.js";
import { GameTile } from "../map/tile.js";
import { Character } from "../entities/character.js";
import { tickMovement } from "../systems/movement.js";

describe("tickMovement", () => {
  it("moves a character along its path", () => {
    const grid = new TileGrid(10, 10);
    const char = new Character("c1", "Test", { col: 0, row: 0 });
    char.setPath([
      { col: 0, row: 0 },
      { col: 1, row: 0 },
      { col: 2, row: 0 },
    ]);

    const characters = new Map([["c1", char]]);
    const moves = tickMovement(characters, grid);

    expect(moves.length).toBe(1);
    expect(moves[0].from).toEqual({ col: 0, row: 0 });
    expect(moves[0].to).toEqual({ col: 1, row: 0 });
    expect(char.position).toEqual({ col: 1, row: 0 });
  });

  it("stops movement when tile is not walkable", () => {
    const grid = new TileGrid(10, 10);
    grid.setTile(1, 0, new GameTile("water", false));

    const char = new Character("c1", "Test", { col: 0, row: 0 });
    char.setPath([
      { col: 0, row: 0 },
      { col: 1, row: 0 },
      { col: 2, row: 0 },
    ]);

    const characters = new Map([["c1", char]]);
    const moves = tickMovement(characters, grid);

    expect(moves.length).toBe(0);
    expect(char.position).toEqual({ col: 0, row: 0 });
    expect(char.hasPath()).toBe(false); // path cleared
  });

  it("completes path and stops", () => {
    const grid = new TileGrid(10, 10);
    const char = new Character("c1", "Test", { col: 0, row: 0 });
    char.setPath([
      { col: 0, row: 0 },
      { col: 1, row: 0 },
    ]);

    const characters = new Map([["c1", char]]);

    // First tick
    tickMovement(characters, grid);
    expect(char.position).toEqual({ col: 1, row: 0 });

    // Second tick - no more path
    const moves = tickMovement(characters, grid);
    expect(moves.length).toBe(0);
    expect(char.position).toEqual({ col: 1, row: 0 });
  });
});
