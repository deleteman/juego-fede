import { describe, expect, it } from 'vitest';
import { contentWithWalls, TEST_CONTENT } from '../../tests/builders';
import { ticksPerHour } from '../core/calendar';
import type { Command } from '../core/commands';
import type { SimEvent } from '../core/events';
import { createCtx, tick } from '../tick';
import { NO_TILE, unitsOf } from '../world/storage';
import { applyCommand, createWorld, type World } from '../world/world';
import { CLEARED_BY, MYCELIUM_EVENTS, updateMycelium } from './mycelium';
import { putUnits } from './storage-ops';
import { TOOL_EVENTS, TOOL_REJECT } from './tool-commands';

const LIME = TEST_CONTENT.mycelium.lime;
const TPH = ticksPerHour(TEST_CONTENT.config.ticksPerDay);
/** 7×7 a la sombra total: con humedad el hongo sube en todas las casillas. */
const content = (() => {
  const base = contentWithWalls(7, 7, []);
  return { ...base, terrain: { ...base.terrain, shade: new Array<number>(49).fill(1) } };
})();

function setup(lime = 3): { world: World; events: SimEvent[]; step: (cmd?: Command) => void } {
  const world = createWorld(7, content);
  world.player.x = 3;
  world.player.y = 3;
  world.farm.moisture.fill(0.8);
  const ctx = createCtx(world, content);
  if (lime > 0) putUnits(world, ctx, 'lime', lime, 'backpack', NO_TILE, 1, 1);
  const events: SimEvent[] = [];
  return {
    world,
    events,
    step: (cmd) => {
      if (cmd !== undefined) applyCommand(world, cmd);
      tick(world, ctx, [updateMycelium]);
      events.push(...ctx.events);
    },
  };
}

describe('tool-commands', () => {
  it('encala el cuadrado de radio lime.radius: mata nodos y esporas y gasta una cal', () => {
    const run = setup();
    const m = run.world.mycelium;
    m.spore.fill(50);
    m.nodeTile[0] = 3 * 7 + 4;
    m.nodeEvent[0] = 7;
    m.nodeTile[1] = 0;
    m.nodeEvent[1] = 8;
    m.nodeCount = 2;
    run.step({ type: 'lime', x: 3, y: 3, tool: 'hands' });
    const limed = run.events.find((e) => e.type === MYCELIUM_EVENTS.limed);
    expect(limed?.actors).toEqual([3 * 7 + 3]);
    const cleared = run.events.filter((e) => e.type === MYCELIUM_EVENTS.cleared);
    expect(cleared.map((e) => [...e.actors, e.cause])).toEqual([[3 * 7 + 4, CLEARED_BY.lime, limed?.id]]);
    expect(m.nodeCount).toBe(1);
    expect(m.nodeTile[0]).toBe(0); // el que quedaba fuera, movido al hueco
    const side = 2 * LIME.radius + 1;
    expect(m.limeCount).toBe(side * side);
    expect(m.lime[3 * 7 + 3]).toBe(LIME.hours - 1); // el comando cae a la hora en punto: esa hora ya cuenta
    expect(m.spore[3 * 7 + 3]).toBe(0);
    expect(m.spore[0]).toBeGreaterThan(0);
    expect(unitsOf(run.world.storage, 'lime', 'backpack', NO_TILE)).toBe(2);
  });

  it('no deja subir el hongo mientras dura la cal y la cal se gasta con las horas', () => {
    const run = setup();
    run.step({ type: 'lime', x: 3, y: 3, tool: 'hands' });
    const limed = 3 * 7 + 3;
    const far = 0;
    const before = run.world.mycelium.spore[far] ?? 0;
    for (let t = 1; t < 24 * TPH; t++) run.step();
    expect(run.world.mycelium.spore[limed]).toBe(0);
    expect(run.world.mycelium.spore[far]).toBeGreaterThan(before);
    expect(run.world.mycelium.lime[limed]).toBeLessThan(LIME.hours);
    expect(run.world.mycelium.lime[limed]).toBeGreaterThan(0);
  });

  it('rechaza encalar sin cal o lejos', () => {
    const run = setup(0);
    run.step({ type: 'lime', x: 3, y: 3, tool: 'hands' });
    run.step({ type: 'lime', x: 6, y: 6, tool: 'hands' });
    run.step({ type: 'lime', x: -1, y: 0, tool: 'hands' });
    expect(run.events.filter((e) => e.type === TOOL_EVENTS.rejected).map((e) => e.actors[0])).toEqual([
      TOOL_REJECT.noItem,
      TOOL_REJECT.outOfReach,
      TOOL_REJECT.outOfBounds,
    ]);
    expect(run.world.mycelium.limeCount).toBe(0);
  });
});
