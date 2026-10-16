import type { TerrainType } from "@super-world/shared";

export class GameTile {
  terrain: TerrainType;
  walkable: boolean;
  address: string[];
  events: string[];
  occupants: Set<string>;
  buildingId: string | null;
  resourceNodeId: string | null;

  constructor(terrain: TerrainType = "grass", walkable: boolean = true) {
    this.terrain = terrain;
    this.walkable = walkable;
    this.address = [];
    this.events = [];
    this.occupants = new Set();
    this.buildingId = null;
    this.resourceNodeId = null;
  }

  addOccupant(entityId: string): void {
    this.occupants.add(entityId);
  }

  removeOccupant(entityId: string): void {
    this.occupants.delete(entityId);
  }

  hasOccupant(entityId: string): boolean {
    return this.occupants.has(entityId);
  }

  isBlocked(): boolean {
    return !this.walkable;
  }

  setAddress(parts: string[]): void {
    this.address = parts;
  }

  addEvent(eventId: string): void {
    this.events.push(eventId);
  }

  removeEvent(eventId: string): void {
    const idx = this.events.indexOf(eventId);
    if (idx !== -1) {
      this.events.splice(idx, 1);
    }
  }
}
