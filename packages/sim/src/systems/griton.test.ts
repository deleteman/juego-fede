import { describe, expect, it } from 'vitest';
import { contentWithWalls, TEST_CONTENT, worldWith, type WorldSpec } from '../../tests/builders';
import type { SimEvent } from '../core/events';
import { hashWorld } from '../core/hash';
import { createCtx, SYSTEMS, tick, type TickCtx } from '../tick';
import { createFields } from '../world/fields';
import type { World } from '../world/world';
import { GRITON_EVENTS } from './griton';
import { HORDE_EVENTS } from './horde';

// Golden de 1.000 ticks: 300 errantes y 6 gritones sembrados por el contenido, seed 7.
const GOLDEN_GRITON = 2634512060;
/** Con ticksPerDay = 100 (TEST_CONTENT), el tick 50 es mediodía. */
const NOON = 50;

type Run = { world: World; ctx: TickCtx; events: SimEvent[] };

function setup(spec: WorldSpec): Run {
  const content = contentWithWalls(64, 64, []);
  const world = worldWith({ tick: NOON, player: { x: 32, y: 32 }, ...spec });
  Object.assign(world.fields, createFields(content));
  return { world, ctx: createCtx(world, content), events: [] };
}

/** Avanza n ticks guardando todos los eventos (ctx.events se vacía en cada tick). */
function step(run: Run, n: number): void {
  for (let i = 0; i < n; i++) {
    tick(run.world, run.ctx);
    run.events.push(...run.ctx.events);
  }
}

/** 20 errantes en corro a 20–28 tiles del jugador: fuera de su vista, dentro del alcance de un grito. */
function farRing(): [number, number][] {
  const ring: [number, number][] = [];
  for (let k = 0; k < 20; k++) {
    const r = 20 + (k % 5) * 2;
    ring.push([32 + Math.cos(k) * r, 32 + Math.sin(k) * r]);
  }
  return ring;
}

const ofType = (run: Run, type: string): SimEvent[] => run.events.filter((e) => e.type === type);

describe('griton', () => {
  it('convierte un encuentro en horda cuando ve al jugador', () => {
    const run = setup({ zombies: farRing(), gritones: [[35, 32]] });
    step(run, 300);
    const screams = ofType(run, GRITON_EVENTS.screamed);
    const hordes = ofType(run, HORDE_EVENTS.formed);
    expect(screams.length).toBeGreaterThan(0);
    expect(hordes).toHaveLength(1);
    expect(hordes[0]?.cause).toBe(screams[0]?.id);
    expect(hordes[0]?.actors[0]).toBeGreaterThanOrEqual(TEST_CONTENT.zombies.horde.minAgents);
  });

  it('no forma horda cuando quien ve al jugador es un errante', () => {
    const run = setup({ zombies: [[35, 32], ...farRing()] });
    step(run, 300);
    expect(ofType(run, HORDE_EVENTS.formed)).toHaveLength(0);
  });

  it('grita una vez por enfriamiento mientras persigue', () => {
    const run = setup({ gritones: [[34, 32]] });
    const cooldown = TEST_CONTENT.zombies.griton.cooldownTicks;
    step(run, cooldown * 2 + 1);
    // Grita al empezar a perseguir y otra vez a cada enfriamiento cumplido (nunca más).
    expect(ofType(run, GRITON_EVENTS.screamed).length).toBeLessThanOrEqual(3);
    expect(ofType(run, GRITON_EVENTS.screamed).length).toBeGreaterThanOrEqual(1);
  });

  it('no grita cuando solo oye el grito de otro gritón', () => {
    // El primero ve al jugador; el segundo, a 20 tiles y fuera de su vista, solo lo oye.
    const run = setup({
      gritones: [
        [35, 32],
        [12, 32],
      ],
    });
    step(run, 20);
    const screams = ofType(run, GRITON_EVENTS.screamed);
    expect(screams).toHaveLength(1);
    expect(screams[0]?.actors[0]).toBeGreaterThan(30);
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks con gritones', () => {
    const once = (): number => {
      const world = worldWith({ seed: 7, player: { x: 32, y: 32 } });
      const content = {
        ...TEST_CONTENT,
        zombies: { ...TEST_CONTENT.zombies, spawn: { count: 300, minDistanceTiles: 8, gritones: 6 } },
      };
      const ctx = createCtx(world, content);
      for (let i = 0; i < 1000; i++) tick(world, ctx, SYSTEMS);
      return hashWorld(world);
    };
    expect(once()).toBe(once());
    expect(once()).toBe(GOLDEN_GRITON);
  });
});
