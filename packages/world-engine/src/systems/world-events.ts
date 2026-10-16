import type { TileCoord } from "@super-world/shared";

export type WorldEventType = "monster_wave" | "caravan" | "weather_change" | "discovery";

export interface WorldEvent {
  id: string;
  type: WorldEventType;
  description: string;
  position?: TileCoord;
  startTick: number;
  durationTicks: number;
  active: boolean;
  data: Record<string, unknown>;
}

export class WorldEventScheduler {
  private events: WorldEvent[] = [];
  private scheduled: Array<{ tick: number; event: WorldEvent }> = [];

  scheduleEvent(event: WorldEvent, triggerTick: number): void {
    this.scheduled.push({ tick: triggerTick, event });
  }

  /** Tick events. Returns newly triggered events. */
  tickEvents(currentTick: number): WorldEvent[] {
    const triggered: WorldEvent[] = [];

    // Activate scheduled events
    for (let i = this.scheduled.length - 1; i >= 0; i--) {
      const entry = this.scheduled[i];
      if (currentTick >= entry.tick) {
        entry.event.active = true;
        entry.event.startTick = currentTick;
        this.events.push(entry.event);
        triggered.push(entry.event);
        this.scheduled.splice(i, 1);
      }
    }

    // Deactivate expired events
    for (const event of this.events) {
      if (event.active && currentTick >= event.startTick + event.durationTicks) {
        event.active = false;
      }
    }

    return triggered;
  }

  getActiveEvents(): WorldEvent[] {
    return this.events.filter((e) => e.active);
  }

  cancelEvent(eventId: string): void {
    // Cancel from scheduled
    const schedIdx = this.scheduled.findIndex((s) => s.event.id === eventId);
    if (schedIdx !== -1) {
      this.scheduled.splice(schedIdx, 1);
      return;
    }

    // Deactivate from active
    const event = this.events.find((e) => e.id === eventId);
    if (event) {
      event.active = false;
    }
  }
}
