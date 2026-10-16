import { TICK_RATE } from "@super-world/shared";
import type { World } from "@super-world/world-engine";
import { ActionExecutor } from "@super-world/world-engine";
import type { AgentAction } from "@super-world/agent-brain";
import type { ActionResult } from "@super-world/world-engine";

export interface GameLoopConfig {
  tickRate?: number;
  onTick?: (tick: number) => void;
  onActionComplete?: (results: ActionResult[]) => void;
  onError?: (error: Error) => void;
}

export class GameLoop {
  private world: World;
  private running: boolean = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private _tickRate: number;
  private _tickMs: number;

  /** The action executor that translates decisions into world mutations. */
  readonly actionExecutor: ActionExecutor;

  /** Queue of AI decisions to apply on next tick. */
  private decisionQueue: Array<{ agentId: string; action: AgentAction }> = [];

  /** Queue of player commands to process. */
  private commandQueue: Array<{ characterId: string; command: unknown }> = [];

  private _onTick?: (tick: number) => void;
  private _onActionComplete?: (results: ActionResult[]) => void;
  private onError?: (error: Error) => void;

  constructor(world: World, config?: GameLoopConfig) {
    this.world = world;
    this._tickRate = config?.tickRate ?? TICK_RATE;
    this._tickMs = 1000 / this._tickRate;
    this._onTick = config?.onTick;
    this._onActionComplete = config?.onActionComplete;
    this.onError = config?.onError;
    this.actionExecutor = new ActionExecutor(world);
  }

  get tickRate(): number {
    return this._tickRate;
  }

  set onTick(cb: ((tick: number) => void) | undefined) {
    this._onTick = cb;
  }

  set onActionComplete(cb: ((results: ActionResult[]) => void) | undefined) {
    this._onActionComplete = cb;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.timer = setInterval(() => this.step(), this._tickMs);
  }

  stop(): void {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private step(): void {
    try {
      // 1. Process pending player commands
      this.processCommands();
      // 2. Apply pending AI decisions (feed into action executor)
      this.applyDecisions();
      // 3. Tick the action executor (process active actions)
      const actionResults = this.actionExecutor.tick();
      if (actionResults.length > 0) {
        this._onActionComplete?.(actionResults);
      }
      // 4. Tick the world (movement, construction, production, etc.)
      this.world.tickUpdate();
      // 5. Callback
      this._onTick?.(this.world.tick);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      if (this.onError) {
        this.onError(error);
      } else {
        console.error("[GameLoop] Unhandled error in tick:", error);
      }
    }
  }

  /** Queue an AI decision for next tick. */
  queueDecision(agentId: string, action: AgentAction): void {
    this.decisionQueue.push({ agentId, action });
  }

  /** Queue a player command. */
  queueCommand(characterId: string, command: unknown): void {
    this.commandQueue.push({ characterId, command });
  }

  private processCommands(): void {
    const commands = this.commandQueue.splice(0);
    for (const { characterId, command } of commands) {
      const character = this.world.getCharacter(characterId);
      if (!character) {
        console.warn(`[GameLoop] processCommands: character "${characterId}" not found, dropping command`);
        continue;
      }

      const cmd = command as { type: string; [key: string]: unknown };

      // Convert player commands into agent actions for the executor.
      this.actionExecutor.setAction(characterId, {
        type: cmd.type as AgentAction["type"],
        targetPosition: cmd.targetPosition as AgentAction["targetPosition"],
        targetEntityId: cmd.targetEntityId as AgentAction["targetEntityId"],
        path: cmd.path as AgentAction["path"],
        description: (cmd.description as string) ?? cmd.type,
      });
    }
  }

  private applyDecisions(): void {
    const decisions = this.decisionQueue.splice(0);
    for (const { agentId, action } of decisions) {
      this.actionExecutor.setAction(agentId, action);
    }
  }

  get isRunning(): boolean {
    return this.running;
  }

  get currentTick(): number {
    return this.world.tick;
  }
}
