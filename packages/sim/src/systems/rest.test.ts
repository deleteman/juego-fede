import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { tickOfHour } from '../core/calendar';
import type { SimEvent } from '../core/events';
import { createCtx, SYSTEMS, tick } from '../tick';
import { applyCommand } from '../world/world';
import { REST_EVENTS } from './rest';

const { ticksPerDay: TPD, duskHour, dawnHour } = TEST_CONTENT.config;
const DUSK = tickOfHour(duskHour, TPD);
const DAWN = tickOfHour(dawnHour, TPD);

function run(
  startTick: number,
  ticks: number,
  sleepAt = 0,
): { events: SimEvent[]; world: ReturnType<typeof worldWith> } {
  const world = worldWith({ tick: startTick });
  const ctx = createCtx(world, TEST_CONTENT);
  const events: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    if (i === sleepAt) applyCommand(world, { type: 'sleep' });
    if (world.player.sleeping === 1) applyCommand(world, { type: 'setMoveIntent', dx: 1, dy: 0 });
    tick(world, ctx, SYSTEMS);
    events.push(...ctx.events);
  }
  return { events, world };
}

describe('rest', () => {
  it('duerme de noche, no se mueve y despierta en el tick del amanecer', () => {
    const { events, world } = run(DUSK, TPD - DUSK + DAWN + 1);
    const woke = events.find((e) => e.type === REST_EVENTS.woke);
    const dawn = events.find((e) => e.type === 'day.dawn');
    expect(events.some((e) => e.type === REST_EVENTS.slept)).toBe(true);
    expect(woke?.tick).toBe(dawn?.tick);
    expect(world.player.sleeping).toBe(0);
    expect(world.player.x).toBe(0);
  });

  it('rechaza dormir de día', () => {
    const { events, world } = run(DAWN + 10, 1);
    expect(events.map((e) => e.type)).toContain(REST_EVENTS.rejected);
    expect(world.player.sleeping).toBe(0);
  });
});
