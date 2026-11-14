// Un paso de simulación: comandos, después sistemas en orden fijo, después avanza el reloj.
import type { Command } from './core/commands';
import { createEmitter, type Emit, type SimEvent } from './core/events';
import { createRng, type Rng } from './core/rng';
import type { World } from './world/world';

/** Se sustituye por el bundle tipado de @barbecho/content cuando exista. */
export type SimContent = Readonly<Record<string, never>>;

export type TickCtx = {
  readonly world: World;
  readonly rng: Rng;
  readonly emit: Emit;
  readonly content: SimContent;
  readonly log: (msg: string) => void;
  /** Eventos emitidos en el último tick; se vacía al empezar cada tick. */
  readonly events: SimEvent[];
};

export type System = (world: World, ctx: TickCtx) => void;

/** Orden fijo de sistemas. Cambiarlo cambia los goldens: explicar el porqué en el commit. */
export const SYSTEMS: readonly System[] = [];

export type CtxOptions = { log?: (msg: string) => void };

const noLog = (): void => {};

/** Contexto ligado a un World; se crea una vez (y otra vez tras cargar), no por tick. */
export function createCtx(world: World, content: SimContent, options: CtxOptions = {}): TickCtx {
  const events: SimEvent[] = [];
  return {
    world,
    rng: createRng(world.seed, world.rng),
    emit: createEmitter(world, events),
    content,
    log: options.log ?? noLog,
    events,
  };
}

function applyQueued(command: Command): void {
  switch (command.type) {
    case 'noop':
      return;
  }
}

/** `systems` solo se pasa en tests; el juego usa siempre SYSTEMS. */
export function tick(world: World, ctx: TickCtx, systems: readonly System[] = SYSTEMS): void {
  if (ctx.world !== world) throw new Error('TickCtx creado para otro World');
  ctx.events.length = 0;
  for (let i = 0; i < world.commands.length; i++) {
    const command = world.commands[i];
    if (command !== undefined) applyQueued(command);
  }
  world.commands.length = 0;
  for (let i = 0; i < systems.length; i++) systems[i]?.(world, ctx);
  world.tick++;
}
