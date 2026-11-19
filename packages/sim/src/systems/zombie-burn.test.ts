import { describe, expect, it } from 'vitest';
import { contentWithWalls, runTicks, TEST_CONTENT, worldWith } from '../../tests/builders';
import { CHRONICLE_TEMPLATES } from '../chronicle';
import type { Command } from '../core/commands';
import type { SimEvent } from '../core/events';
import { hashWorld } from '../core/hash';
import { createCtx, tick, type SimContent, type System } from '../tick';
import { spawnAgent } from '../world/agents';
import { NO_TILE } from '../world/storage';
import { applyCommand, createWorld, NO_EVENT, type World } from '../world/world';
import { FIRE_EVENTS, updateFire } from './fire';
import { fireTables } from './fire-tables';
import { updateFields } from './fields';
import { putUnits } from './storage-ops';
import { updateMovement } from './movement';
import { updateZombies } from './zombies';
import { BURN_EVENTS, updateZombieBurn } from './zombie-burn';

const GOLDEN_BURN = 1323474553;
const MEADOW = TEST_CONTENT.soilOrder.indexOf('meadow');
const ZB = TEST_CONTENT.fire.zombie;

/** Pradera de 10×3 sin estructuras; `zombie` sustituye parte del bloque de zombies en llamas. */
function field(zombie: Partial<SimContent['fire']['zombie']> = {}): SimContent {
  const base = contentWithWalls(10, 3, []);
  return {
    ...base,
    terrain: { ...base.terrain, soil: new Array<number>(30).fill(MEADOW) },
    fire: { ...TEST_CONTENT.fire, zombie: { ...ZB, ...zombie } },
  };
}

type Run = { world: World; events: SimEvent[]; step: (cmd?: Command) => void; steps: (n: number) => void };

/** Jugador en (1,1) con cerillas, un zombie quieto en el centro de (zx, 1); solo corren el fuego y este sistema. */
function setup(content: SimContent, zx: number, systems: readonly System[] = [updateFire, updateZombieBurn]): Run {
  const world = createWorld(7, content);
  world.player.x = 1.5;
  world.player.y = 1.5;
  world.farm.moisture.fill(0.2);
  world.zombies.seeded = 1;
  spawnAgent(world.zombies.agents, 0, zx + 0.5, 1.5);
  const ctx = createCtx(world, content);
  putUnits(world, ctx, 'matches', 5, 'backpack', NO_TILE, 1, 1);
  const events: SimEvent[] = [];
  const step = (cmd?: Command): void => {
    if (cmd !== undefined) applyCommand(world, cmd);
    tick(world, ctx, systems);
    events.push(...ctx.events);
  };
  return {
    world,
    events,
    step,
    steps: (n) => {
      for (let i = 0; i < n; i++) step();
    },
  };
}

const of = (run: Run, type: string): SimEvent[] => run.events.filter((e) => e.type === type);
const lightWith = (world: World, cause: number): boolean => {
  const f = world.fields;
  for (let k = 0; k < f.lightCount; k++) if (f.lightCause[k] === cause) return true;
  return false;
};

describe('zombie-burn', () => {
  it('prende al zombie cuando pisa una casilla en llamas, con el fuego como causa y una luz propia', () => {
    const run = setup(field(), 2);
    run.step({ type: 'ignite', x: 2, y: 1, tool: 'hands' });
    const [ignited] = of(run, BURN_EVENTS.ignited);
    expect(ignited?.cause).toBe(of(run, FIRE_EVENTS.ignited)[0]?.id);
    const t = run.world.zombies.agents;
    expect(t.burn[0]).toBe(run.world.tick - 1 + ZB.burnTicks);
    expect(lightWith(run.world, ignited?.id ?? -1)).toBe(true);
  });

  it('no prende al zombie cuando el fuego está en otra casilla', () => {
    const run = setup(field(), 6);
    run.step({ type: 'ignite', x: 2, y: 1, tool: 'hands' });
    run.steps(3);
    expect(of(run, BURN_EVENTS.ignited)).toHaveLength(0);
    expect(run.world.zombies.agents.burn[0]).toBe(0);
  });

  it('consume al zombie cuando pasan burnTicks, sin dejar su luz, y la Crónica lo cuenta', () => {
    const run = setup(field({ burnTicks: 20 }), 2);
    run.step({ type: 'ignite', x: 2, y: 1, tool: 'hands' });
    run.steps(20);
    const ignited = of(run, BURN_EVENTS.ignited)[0];
    const [burned] = of(run, BURN_EVENTS.burned);
    expect(burned?.cause).toBe(ignited?.id);
    expect(run.world.zombies.agents.count).toBe(0);
    expect(lightWith(run.world, ignited?.id ?? -1)).toBe(false);
    for (const type of [BURN_EVENTS.ignited, BURN_EVENTS.burned, BURN_EVENTS.doused, BURN_EVENTS.carried]) {
      expect(CHRONICLE_TEMPLATES[type]).toBeDefined();
    }
  });

  it('abre un incendio nuevo cuando un zombie ardiendo pisa hierba y no ardía nada', () => {
    const run = setup(field({ carryChance: 1 }), 5);
    const t = run.world.zombies.agents;
    t.burn[0] = 500;
    t.burnC[0] = 1; // causa: el evento 0, ajeno al test
    run.steps(TEST_CONTENT.fire.stepTicks);
    const [carried] = of(run, BURN_EVENTS.carried);
    expect(carried?.actors[0]).toBe(15);
    expect(carried?.cause).toBe(0);
    expect(run.world.fire.left[15]).toBeGreaterThan(0);
    expect(run.world.fire.episode).toBe(carried?.id);
    expect(lightWith(run.world, 0)).toBe(true);
  });

  it('no prende lo que pisa cuando la casilla ya es ceniza', () => {
    const run = setup(field({ carryChance: 1 }), 5);
    run.world.fire.ash[15] = 10;
    run.world.fire.ashCount = 1;
    run.world.zombies.agents.burn[0] = 500;
    run.world.zombies.agents.burnC[0] = 1;
    run.steps(TEST_CONTENT.fire.stepTicks * 2);
    expect(run.world.fire.count).toBe(0);
    expect(run.world.fire.episode).toBe(NO_EVENT);
  });

  it('apaga al zombie cuando llueve, y sigue en pie', () => {
    const run = setup(field({ rainDouse: 1 }), 5);
    run.world.weather.precip = 1;
    run.world.zombies.agents.burn[0] = 500;
    run.world.zombies.agents.burnC[0] = 1;
    run.steps(TEST_CONTENT.fire.stepTicks);
    expect(of(run, BURN_EVENTS.doused)[0]?.cause).toBe(0);
    expect(run.world.zombies.agents.count).toBe(1);
    expect(run.world.zombies.agents.burn[0]).toBe(0);
    expect(lightWith(run.world, 0)).toBe(false);
  });

  it('da el mismo hash cuando el seed es 7 y los zombies cruzan un incendio durante 1.000 ticks', () => {
    const once = (): number => {
      // Una casilla de pradera que arde y un anillo de errantes a dos tiles que ven al jugador y lo cruzan. Sin
      // tiempo atmosférico: la lluvia del contenido de test los apagaría a todos antes de consumirse.
      const w = TEST_CONTENT.terrain.width;
      const meadow = TEST_CONTENT.terrain.soil.findIndex(
        (s, i) => s === MEADOW && fireTables(TEST_CONTENT).staticFuel[i] !== 0 && i % w > 8 && i / w > 8,
      );
      const [x, y] = [meadow % w, Math.floor(meadow / w)];
      const ring: [number, number][] = [];
      for (let k = 0; k < 12; k++) ring.push([x + 0.5 + 2 * Math.cos(k / 2), y + 0.5 + 2 * Math.sin(k / 2)]);
      const world = worldWith({ seed: 7, player: { x: x + 0.5, y: y + 0.5 }, zombies: ring });
      const ctx = createCtx(world, TEST_CONTENT);
      putUnits(world, ctx, 'matches', 3, 'backpack', NO_TILE, 1, 1);
      runTicks(world, 1000, {
        systems: [updateMovement, updateFire, updateZombieBurn, updateFields, updateZombies],
        script: (t) => (t === 0 ? { type: 'ignite', x, y, tool: 'hands' } : null),
      });
      // Alguno se ha consumido: el hash cubre el camino entero (prenderse, llevar el fuego, consumirse).
      expect(world.zombies.agents.count).toBeLessThan(ring.length);
      return hashWorld(world);
    };
    expect(once()).toBe(once());
    expect(once()).toBe(GOLDEN_BURN);
  });
});
