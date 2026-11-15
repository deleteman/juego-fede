// Corre N días headless con un guion de comandos; lo comparten run-days, dump-chronicle y tests/sim.
import { performance } from 'node:perf_hooks';
import {
  applyCommand,
  createCtx,
  createWorld,
  tick,
  type Command,
  type SimContent,
  type SimEvent,
  type World,
} from '@barbecho/sim';

export type SimulateOptions = {
  seed: number;
  days: number;
  content: SimContent;
  /** Comando a enviar antes del tick `t`, o null. Lee el mundo (como el jugador lee la pantalla), no lo muta. */
  script?: (t: number, world: Readonly<World>) => Command | null;
  /** Tras cada tick, con sus eventos y lo que tardó (ms). */
  onTick?: (world: World, events: readonly SimEvent[], ms: number) => void;
  /** Al cerrar cada día (`day` empieza en 1). */
  onDay?: (world: World, day: number) => void;
};

export function simulate(options: SimulateOptions): World {
  const world = createWorld(options.seed, options.content);
  const ctx = createCtx(world, options.content);
  const ticksPerDay = options.content.config.ticksPerDay;
  const { script, onTick, onDay } = options;
  for (let day = 1; day <= options.days; day++) {
    for (let i = 0; i < ticksPerDay; i++) {
      const command = script?.(world.tick, world) ?? null;
      if (command !== null) applyCommand(world, command);
      if (onTick === undefined) {
        tick(world, ctx);
        continue;
      }
      const start = performance.now();
      tick(world, ctx);
      onTick(world, ctx.events, performance.now() - start);
    }
    onDay?.(world, day);
  }
  return world;
}

/** Percentil `p` (0..1) de una muestra; ordena una copia. */
export function percentile(samples: Float64Array, p: number): number {
  if (samples.length === 0) return 0;
  const sorted = samples.slice().sort();
  return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 0;
}
