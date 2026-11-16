import { describe, expect, it } from 'vitest';
import { ctxFor, TEST_CONTENT, worldWith } from '../../tests/builders';
import type { World } from '../world/world';
import { ZSTATE } from '../world/zombies';
import { HORDE_EVENTS, updateHorde } from './horde';

const MIN = TEST_CONTENT.zombies.horde.minAgents;

/** `n` zombies en (10 + k, 20) que investigan con la causa `cause` (id + 1, como memC). */
function group(n: number, cause: number, state: number = ZSTATE.investigate): World {
  const world = worldWith({ zombies: Array.from({ length: n }, (_, k) => [10 + k, 20] as const) });
  const t = world.zombies.agents;
  for (let i = 0; i < t.count; i++) {
    t.state[i] = state;
    t.memC[i] = cause;
  }
  return world;
}

const hordes = (world: World, times = 1): number[][] => {
  const ctx = ctxFor(world);
  const out: number[][] = [];
  for (let k = 0; k < times; k++) {
    ctx.events.length = 0;
    updateHorde(world, ctx);
    for (const e of ctx.events) if (e.type === HORDE_EVENTS.formed) out.push([e.cause ?? -1, ...e.actors]);
  }
  return out;
};

describe('horde', () => {
  it('avisa una horda con su causa, su tamaño y su centro cuando bastantes comparten estímulo', () => {
    const world = group(MIN, 8);
    // memC = 8 es el evento 7; el centro de x = 10…10+MIN−1.
    expect(hordes(world)).toEqual([[7, MIN, Math.floor(10 + (MIN - 1) / 2), 20]]);
  });

  it('no avisa cuando el grupo no llega al mínimo', () => {
    expect(hordes(group(MIN - 1, 8))).toEqual([]);
  });

  it('avisa una sola vez por estímulo aunque la horda siga junta', () => {
    expect(hordes(group(MIN, 8), 5)).toHaveLength(1);
  });

  it('no cuenta a los que derivan ni a los que no tienen causa', () => {
    expect(hordes(group(MIN, 8, ZSTATE.drift))).toEqual([]);
    expect(hordes(group(MIN, 0))).toEqual([]);
  });

  it('avisa las dos en orden de causa cuando dos estímulos cruzan el umbral a la vez', () => {
    const world = group(MIN * 2, 0);
    const t = world.zombies.agents;
    for (let i = 0; i < t.count; i++) t.memC[i] = i < MIN ? 9 : 4;
    expect(hordes(world).map((h) => h[0])).toEqual([3, 8]);
    expect(world.zombies.lastHorde).toBe(9);
  });
});
