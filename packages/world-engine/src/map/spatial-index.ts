import type { TileCoord } from "@super-world/shared";

export class SpatialIndex {
  private cellSize: number;
  private cells: Map<string, Set<string>>;
  private entityPositions: Map<string, TileCoord>;
  private addressIndex: Map<string, Set<string>>;

  constructor(cellSize: number = 8) {
    this.cellSize = cellSize;
    this.cells = new Map();
    this.entityPositions = new Map();
    this.addressIndex = new Map();
  }

  private cellKey(col: number, row: number): string {
    const cx = Math.floor(col / this.cellSize);
    const cy = Math.floor(row / this.cellSize);
    return `${cx},${cy}`;
  }

  updateEntityPosition(entityId: string, newPos: TileCoord): void {
    // Remove from old cell
    const oldPos = this.entityPositions.get(entityId);
    if (oldPos) {
      const oldKey = this.cellKey(oldPos.col, oldPos.row);
      const oldCell = this.cells.get(oldKey);
      if (oldCell) {
        oldCell.delete(entityId);
        if (oldCell.size === 0) this.cells.delete(oldKey);
      }
    }

    // Add to new cell
    this.entityPositions.set(entityId, { col: newPos.col, row: newPos.row });
    const newKey = this.cellKey(newPos.col, newPos.row);
    let cell = this.cells.get(newKey);
    if (!cell) {
      cell = new Set();
      this.cells.set(newKey, cell);
    }
    cell.add(entityId);
  }

  removeEntity(entityId: string): void {
    const pos = this.entityPositions.get(entityId);
    if (pos) {
      const key = this.cellKey(pos.col, pos.row);
      const cell = this.cells.get(key);
      if (cell) {
        cell.delete(entityId);
        if (cell.size === 0) this.cells.delete(key);
      }
    }
    this.entityPositions.delete(entityId);

    // Remove from address index
    for (const [, entitySet] of this.addressIndex) {
      entitySet.delete(entityId);
    }
  }

  getEntitiesInRadius(center: TileCoord, radius: number): string[] {
    const results: string[] = [];
    const minCX = Math.floor((center.col - radius) / this.cellSize);
    const maxCX = Math.floor((center.col + radius) / this.cellSize);
    const minCY = Math.floor((center.row - radius) / this.cellSize);
    const maxCY = Math.floor((center.row + radius) / this.cellSize);

    const radiusSq = radius * radius;

    for (let cx = minCX; cx <= maxCX; cx++) {
      for (let cy = minCY; cy <= maxCY; cy++) {
        const cell = this.cells.get(`${cx},${cy}`);
        if (!cell) continue;
        for (const entityId of cell) {
          const pos = this.entityPositions.get(entityId);
          if (!pos) continue;
          const dx = pos.col - center.col;
          const dy = pos.row - center.row;
          if (dx * dx + dy * dy <= radiusSq) {
            results.push(entityId);
          }
        }
      }
    }

    return results;
  }

  getEntitiesAt(pos: TileCoord): string[] {
    const results: string[] = [];
    const key = this.cellKey(pos.col, pos.row);
    const cell = this.cells.get(key);
    if (!cell) return results;
    for (const entityId of cell) {
      const ePos = this.entityPositions.get(entityId);
      if (ePos && ePos.col === pos.col && ePos.row === pos.row) {
        results.push(entityId);
      }
    }
    return results;
  }

  getEntityPosition(entityId: string): TileCoord | undefined {
    return this.entityPositions.get(entityId);
  }

  setEntityAddress(entityId: string, address: string[]): void {
    // Remove old address entries
    for (const [, entitySet] of this.addressIndex) {
      entitySet.delete(entityId);
    }

    // Add new address entries
    for (const part of address) {
      const key = `address:${part}`;
      let entitySet = this.addressIndex.get(key);
      if (!entitySet) {
        entitySet = new Set();
        this.addressIndex.set(key, entitySet);
      }
      entitySet.add(entityId);
    }
  }

  getEntitiesAtAddress(addressPart: string): string[] {
    const key = `address:${addressPart}`;
    const entitySet = this.addressIndex.get(key);
    if (!entitySet) return [];
    return Array.from(entitySet);
  }
}
