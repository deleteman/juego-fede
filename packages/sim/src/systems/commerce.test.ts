import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import type { Command } from '../core/commands';
import type { SimEvent } from '../core/events';
import { createCtx, SYSTEMS, tick } from '../tick';
import { NO_TILE, unitsOf } from '../world/storage';
import { applyCommand } from '../world/world';
import { COMMERCE_EVENTS, COMMERCE_REJECT } from './commerce';
import { putUnits } from './storage-ops';

const C = TEST_CONTENT;
const [VX, VY] = C.vendors['peddler']?.position ?? [0, 0];

function setup(): { step: (cmd: Command) => void; events: SimEvent[]; world: ReturnType<typeof worldWith> } {
  const world = worldWith({ player: { x: VX, y: VY } });
  const ctx = createCtx(world, C);
  putUnits(world, ctx, 'tomato', 5, 'backpack', NO_TILE, 1, 0.5);
  const events: SimEvent[] = [];
  return {
    world,
    events,
    step: (cmd) => {
      applyCommand(world, cmd);
      tick(world, ctx, SYSTEMS);
      events.push(...ctx.events);
    },
  };
}

describe('commerce', () => {
  it('cobra baseValue × priceFactor por unidad y saca de la mochila', () => {
    const run = setup();
    run.step({ type: 'sell', vendor: 'peddler', item: 'tomato', qty: 3 });
    const price = (C.items['tomato']?.baseValue ?? 0) * (C.vendors['peddler']?.priceFactor ?? 0);
    expect(run.world.player.coins).toBe(price * 3);
    expect(unitsOf(run.world.storage, 'tomato', 'backpack', NO_TILE)).toBe(2);
    expect(run.events.find((e) => e.type === COMMERCE_EVENTS.sold)?.actors[2]).toBe(price * 3);
  });

  it('rechaza con su motivo cuando no se puede vender', () => {
    const run = setup();
    run.step({ type: 'sell', vendor: 'nadie', item: 'tomato', qty: 1 });
    run.step({ type: 'sell', vendor: 'peddler', item: 'oro', qty: 1 });
    run.step({ type: 'sell', vendor: 'peddler', item: 'tomato', qty: 9 });
    run.world.player.x = 40;
    run.step({ type: 'sell', vendor: 'peddler', item: 'tomato', qty: 1 });
    expect(run.events.filter((e) => e.type === COMMERCE_EVENTS.rejected).map((e) => e.actors[0])).toEqual([
      COMMERCE_REJECT.unknownVendor,
      COMMERCE_REJECT.notBought,
      COMMERCE_REJECT.notEnough,
      COMMERCE_REJECT.outOfReach,
    ]);
    expect(run.world.player.coins).toBe(0);
  });

  it('cobra el precio de sells por unidad y mete lo comprado en la mochila', () => {
    const run = setup();
    run.world.player.coins = 20;
    run.step({ type: 'buy', vendor: 'peddler', item: 'matches', qty: 2 });
    const price = C.vendors['peddler']?.sells['matches'] ?? 0;
    expect(run.world.player.coins).toBe(20 - 2 * price);
    expect(unitsOf(run.world.storage, 'matches', 'backpack', NO_TILE)).toBe(2);
    expect(run.events.find((e) => e.type === COMMERCE_EVENTS.bought)?.actors.slice(1, 3)).toEqual([2, 2 * price]);
  });

  it('rechaza con su motivo cuando no se puede comprar', () => {
    const run = setup();
    run.world.player.coins = 3;
    run.step({ type: 'buy', vendor: 'peddler', item: 'tomato', qty: 1 });
    run.step({ type: 'buy', vendor: 'peddler', item: 'lime', qty: 0 });
    run.step({ type: 'buy', vendor: 'peddler', item: 'lime', qty: 1 });
    run.world.player.coins = 100000;
    // Más de lo que cabe en todas las ranuras de la mochila juntas.
    run.step({ type: 'buy', vendor: 'peddler', item: 'lime', qty: 999 });
    expect(run.events.filter((e) => e.type === COMMERCE_EVENTS.rejected).map((e) => e.actors[0])).toEqual([
      COMMERCE_REJECT.notSold,
      COMMERCE_REJECT.notEnough,
      COMMERCE_REJECT.noCoins,
      COMMERCE_REJECT.noRoom,
    ]);
    expect(run.world.player.coins).toBe(100000);
  });
});
