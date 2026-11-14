// Estado mutable de la simulación. Todo lo que hay aquí se serializa (ADR 0002).
import type { Command } from '../core/commands';
import type { RngStates } from '../core/rng';

export type World = {
  readonly seed: number;
  tick: number;
  nextEventId: number;
  readonly rng: RngStates;
  /** Comandos pendientes; se vacía al inicio de cada tick. */
  readonly commands: Command[];
};

export function createWorld(seed: number): World {
  return { seed: seed >>> 0, tick: 0, nextEventId: 0, rng: new Map(), commands: [] };
}

/** Encola un comando; la sim lo aplica al inicio del siguiente tick. */
export function applyCommand(world: World, command: Command): void {
  world.commands.push(command);
}
