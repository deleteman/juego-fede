// Builders de estado mínimo para tests de la sim.
import { CONTENT } from '@barbecho/content';
import type { Command } from '../src/core/commands';
import { createCtx, SYSTEMS, tick, type SimContent, type System, type TickCtx } from '../src/tick';
import { grantCarried } from '../src/systems/storage-ops';
import { storageTables } from '../src/systems/storage-tables';
import { spawnErrante } from '../src/systems/zombies-sense';
import { spawnAgent } from '../src/world/agents';
import { NO_TILE, unitsOf } from '../src/world/storage';
import { applyCommand, createWorld, type Weather, type World } from '../src/world/world';
import { ZKIND } from '../src/world/zombies';

/**
 * Contenido de tests: el bundle real con números redondos en config, independientes del balance.
 * Sin población inicial de zombies: cada test pone los suyos con `worldWith({ zombies })`.
 */
export const TEST_CONTENT: SimContent = Object.freeze({
  ...CONTENT,
  config: Object.freeze({ ...CONTENT.config, playerSpeed: 0.5, ticksPerDay: 100 }),
  zombies: Object.freeze({
    ...CONTENT.zombies,
    spawn: Object.freeze({ ...CONTENT.zombies.spawn, count: 0, gritones: 0 }),
  }),
});

/** TEST_CONTENT con un terreno llano de `width`×`height` y muros (blocked) en los tiles dados. */
export function contentWithWalls(
  width: number,
  height: number,
  walls: readonly (readonly [number, number])[],
  overrides: Partial<SimContent> = {},
): SimContent {
  const n = width * height;
  const blocked = new Array<number>(n).fill(0);
  for (const [x, y] of walls) blocked[y * width + x] = 1;
  const zeros = new Array<number>(n).fill(0);
  return {
    ...TEST_CONTENT,
    terrain: { width, height, soil: zeros, shade: zeros, blocked, covered: zeros, hollow: zeros, tree: zeros },
    ...overrides,
  };
}

export type WorldSpec = {
  seed?: number;
  tick?: number;
  player?: { x: number; y: number };
  weather?: Partial<Weather>;
  /** Errantes en estas posiciones (la población inicial queda sembrada: no aparecen más). */
  zombies?: readonly (readonly [number, number])[];
  /** Gritones en estas posiciones (también dan la población por sembrada). */
  gritones?: readonly (readonly [number, number])[];
};

export function worldWith(spec: WorldSpec = {}): World {
  const world = createWorld(spec.seed ?? 7, TEST_CONTENT);
  world.tick = spec.tick ?? 0;
  if (spec.player !== undefined) {
    world.player.x = spec.player.x;
    world.player.y = spec.player.y;
  }
  if (spec.weather !== undefined) Object.assign(world.weather, spec.weather);
  if (spec.zombies !== undefined) {
    world.zombies.seeded = 1;
    for (const [x, y] of spec.zombies) spawnErrante(world.zombies, x, y);
  }
  if (spec.gritones !== undefined) {
    world.zombies.seeded = 1;
    for (const [x, y] of spec.gritones) spawnAgent(world.zombies.agents, ZKIND.griton, x, y);
  }
  return world;
}

/**
 * Completa en la mochila lo que cuesta colocar `component` (`tiles` casillas de cable trampa): solo lo que falta, para
 * que los intentos rechazados no la llenen. Fuera del tick, como `?backpack=`. No hace nada si el comando no es colocar.
 */
export function stockFor(world: World, ctx: TickCtx, command: Command): void {
  if (command.type !== 'trapPlace') return;
  const def = ctx.content.components[command.component];
  if (def === undefined) return;
  const tiles =
    def.behavior === 'tripwire' ? Math.max(Math.abs(command.x2 - command.x), Math.abs(command.y2 - command.y)) + 1 : 1;
  const backpack = storageTables(ctx.content).carried;
  for (const a of def.cost) {
    const missing = a.qty * tiles - unitsOf(world.storage, a.item, backpack, NO_TILE);
    if (missing > 0) grantCarried(world, ctx, a.item, missing);
  }
}

export function ctxFor(world: World, content: SimContent = TEST_CONTENT): TickCtx {
  return createCtx(world, content);
}

/** Sistema de prueba: tira de su secuencia cada tick y emite eventos encadenados por causa. */
export const probeSystem: System = (_world, ctx) => {
  const roll = ctx.rng.for('probe').nextU32();
  if (roll % 10 === 0) {
    const last = ctx.events[ctx.events.length - 1];
    ctx.emit({ type: 'probe.hit', actors: [roll % 100], cause: last?.id ?? null });
  }
};

/** Comandos que un jugador scripteado envía antes del tick `t`. */
export type Script = (t: number) => Command | null;

/** Guion determinista que gira el joystick cada 37 ticks. */
export const wanderScript: Script = (t) =>
  t % 37 === 0 ? { type: 'setMoveIntent', dx: Math.cos(t), dy: Math.sin(t) } : null;

export type RunOptions = { systems?: readonly System[]; script?: Script };

/** Avanza `ticks` ticks sobre `world` (o uno nuevo con `seed`); por defecto SYSTEMS + probe. */
export function runTicks(seedOrWorld: number | World, ticks: number, options: RunOptions = {}): World {
  const world = typeof seedOrWorld === 'number' ? worldWith({ seed: seedOrWorld }) : seedOrWorld;
  const systems = options.systems ?? [...SYSTEMS, probeSystem];
  const ctx = ctxFor(world);
  for (let i = 0; i < ticks; i++) {
    const command = options.script?.(world.tick) ?? null;
    if (command !== null) applyCommand(world, command);
    tick(world, ctx, systems);
  }
  return world;
}
