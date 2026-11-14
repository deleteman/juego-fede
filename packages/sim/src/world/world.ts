// Estado mutable de la simulación. Todo lo que hay aquí se serializa (ADR 0002).
import type { Command } from '../core/commands';
import type { RngStates } from '../core/rng';

export type Player = {
  /** Posición en tiles. */
  x: number;
  y: number;
  /** Intención de movimiento saneada: finita y de longitud ≤ 1. */
  intentX: number;
  intentY: number;
};

export type World = {
  readonly seed: number;
  tick: number;
  nextEventId: number;
  readonly player: Player;
  readonly rng: RngStates;
  /** Comandos pendientes; se vacía al inicio de cada tick. */
  readonly commands: Command[];
};

export function createPlayer(): Player {
  return { x: 0, y: 0, intentX: 0, intentY: 0 };
}

export function createWorld(seed: number): World {
  return { seed: seed >>> 0, tick: 0, nextEventId: 0, player: createPlayer(), rng: new Map(), commands: [] };
}

/** Encola un comando; la sim lo aplica al inicio del siguiente tick. */
export function applyCommand(world: World, command: Command): void {
  world.commands.push(command);
}
