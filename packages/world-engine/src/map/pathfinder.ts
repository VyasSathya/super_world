import type { TileCoord } from "@super-world/shared";
import type { TileGrid } from "./maze.js";

interface PathNode {
  col: number;
  row: number;
  g: number;
  h: number;
  f: number;
  parent: PathNode | null;
}

function heuristic(a: TileCoord, b: TileCoord): number {
  return Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
}

function coordKey(col: number, row: number): string {
  return `${col},${row}`;
}

const DIRECTIONS: TileCoord[] = [
  { col: 0, row: -1 },
  { col: 1, row: 0 },
  { col: 0, row: 1 },
  { col: -1, row: 0 },
];

/** Find a path from start to end using A*. Returns empty array if no path exists. */
export function findPath(
  grid: TileGrid,
  start: TileCoord,
  end: TileCoord,
  maxIterations: number = 1000,
): TileCoord[] {
  if (!grid.isInBounds(start.col, start.row) || !grid.isInBounds(end.col, end.row)) {
    return [];
  }

  if (!grid.isWalkable(end.col, end.row)) {
    return [];
  }

  if (start.col === end.col && start.row === end.row) {
    return [{ col: start.col, row: start.row }];
  }

  const openList: PathNode[] = [];
  const closedSet = new Set<string>();

  const startNode: PathNode = {
    col: start.col,
    row: start.row,
    g: 0,
    h: heuristic(start, end),
    f: heuristic(start, end),
    parent: null,
  };
  openList.push(startNode);

  let iterations = 0;

  while (openList.length > 0 && iterations < maxIterations) {
    iterations++;

    // Find node with lowest f
    let bestIdx = 0;
    for (let i = 1; i < openList.length; i++) {
      if (openList[i].f < openList[bestIdx].f) {
        bestIdx = i;
      }
    }

    const current = openList[bestIdx];
    openList.splice(bestIdx, 1);

    if (current.col === end.col && current.row === end.row) {
      // Reconstruct path
      const path: TileCoord[] = [];
      let node: PathNode | null = current;
      while (node) {
        path.push({ col: node.col, row: node.row });
        node = node.parent;
      }
      return path.reverse();
    }

    const currentKey = coordKey(current.col, current.row);
    if (closedSet.has(currentKey)) continue;
    closedSet.add(currentKey);

    for (const dir of DIRECTIONS) {
      const newCol = current.col + dir.col;
      const newRow = current.row + dir.row;
      const neighborKey = coordKey(newCol, newRow);

      if (closedSet.has(neighborKey)) continue;
      if (!grid.isWalkable(newCol, newRow)) continue;

      const g = current.g + 1;
      const h = heuristic({ col: newCol, row: newRow }, end);
      const f = g + h;

      // Check if already in open list with a better g
      const existing = openList.find((n) => n.col === newCol && n.row === newRow);
      if (existing && existing.g <= g) continue;

      openList.push({
        col: newCol,
        row: newRow,
        g,
        h,
        f,
        parent: current,
      });
    }
  }

  return [];
}
