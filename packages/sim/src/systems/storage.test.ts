import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { WeatherSeason } from '@barbecho/content';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import type { Command } from '../core/commands';
import type { SimEvent } from '../core/events';
import { hashWorld } from '../core/hash';
import { deserialize, serialize } from '../core/serialize';
import { createCtx, SYSTEMS, tick, type SimContent, type TickCtx } from '../tick';
import { NO_TILE } from '../world/storage';
import { applyCommand, type World } from '../world/world';
import { STORAGE_REJECT } from './storage-commands';
import { depositOutput, putUnits, STORAGE_EVENTS } from './storage-ops';
import { shelfLifeDays, storageTables } from './storage-tables';

const GOLDEN_STORAGE = 1114044723;

const noRain = (w: WeatherSeason): WeatherSeason => ({ ...w, rainStart: 0, rainStop: 1, windShift: 0 });
const DRY: SimContent = {
  ...TEST_CONTENT,
  weather: {
    spring: noRain(TEST_CONTENT.weather.spring),
    summer: noRain(TEST_CONTENT.weather.summer),
    autumn: noRain(TEST_CONTENT.weather.autumn),
    winter: noRain(TEST_CONTENT.weather.winter),
  },
};
const TPD = DRY.config.ticksPerDay;
const SILO = DRY.stores['silo'];
const SILO_AT = SILO?.role === 'placed' ? { x: SILO.position[0], y: SILO.position[1] } : { x: 0, y: 0 };

type Run = { world: World; ctx: TickCtx; events: SimEvent[]; step: (n: number, cmd?: Command) => void };

function setup(player = SILO_AT, content: SimContent = DRY): Run {
  const world = worldWith({ player });
  const ctx = createCtx(world, content);
  const events: SimEvent[] = [];
  return {
    world,
    ctx,
    events,
    step(n, cmd) {
      for (let k = 0; k < n; k++) {
        if (k === 0 && cmd !== undefined) applyCommand(world, cmd);
        tick(world, ctx, SYSTEMS);
        events.push(...ctx.events);
      }
    },
  };
}

const units = (w: World, item: string, store: string): number => {
  const s = w.storage;
  let n = 0;
  for (let i = 0; i < s.count; i++) {
    if (s.itemIds[(s.item[i] ?? 0) - 1] === item && s.storeIds[(s.store[i] ?? 0) - 1] === store) n += s.qty[i] ?? 0;
  }
  return n;
};
const ofType = (events: SimEvent[], type: string): SimEvent[] => events.filter((e) => e.type === type);
const move = (from: string, to: string, item: string, qty: number, x = -1, y = -1): Command => ({
  type: 'move',
  from,
  to,
  item,
  qty,
  x,
  y,
});

describe('storage', () => {
  it('se pudre en el silo a los días que marca su vida útil a la humedad del silo', () => {
    const run = setup();
    putUnits(run.world, run.ctx, 'tomato', 3, 'silo', NO_TILE, 99, 1);
    const silo = DRY.stores['silo'];
    const life = shelfLifeDays(storageTables(DRY).items.get('tomato')!, silo?.role === 'placed' ? silo.humidity : 0);
    run.step(Math.floor(life * TPD) - TPD / 24);
    expect(units(run.world, 'tomato', 'silo')).toBe(3);
    run.step(2 * (TPD / 24));
    const [spoiled] = ofType(run.events, STORAGE_EVENTS.spoiled);
    expect(spoiled?.cause).toBe(99);
    expect(spoiled?.actors[1]).toBe(3);
    expect(run.world.storage.count).toBe(0);
  });

  it('la mochila se estropea antes cuando llueve que con tiempo seco', () => {
    const rainy: SimContent = {
      ...DRY,
      weather: { ...DRY.weather, spring: { ...DRY.weather.spring, rainStart: 1, rainStop: 0 } },
    };
    const dry = setup(SILO_AT, DRY);
    const wet = setup(SILO_AT, rainy);
    for (const r of [dry, wet]) putUnits(r.world, r.ctx, 'wheat', 5, 'backpack', NO_TILE, 1, 1);
    dry.step(TPD);
    wet.step(TPD);
    expect(wet.world.storage.freshness[0]).toBeLessThan(dry.world.storage.freshness[0] ?? 0);
  });

  it('una pila en el suelo se estropea más rápido sobre tierra mojada', () => {
    const run = setup();
    const { width } = DRY.terrain;
    const wetTile = 2 * width + 2;
    const dryTile = 4 * width + 4;
    run.world.farm.moisture[wetTile] = 1;
    run.world.farm.moisture[dryTile] = 0;
    putUnits(run.world, run.ctx, 'wheat', 1, 'ground', wetTile, 1, 1);
    putUnits(run.world, run.ctx, 'wheat', 1, 'ground', dryTile, 2, 1);
    run.step(1);
    const s = run.world.storage;
    const at = (tile: number): number => s.freshness[[...s.tile].indexOf(tile)] ?? 0;
    expect(at(wetTile)).toBeLessThan(at(dryTile));
  });

  it('la cosecha que no cabe en la mochila se queda en el suelo del tile', () => {
    const run = setup();
    // Todas las ranuras de la mochila menos dos unidades: de las 4 cosechadas caben 2.
    const bp = DRY.stores['backpack'];
    const full = bp?.role === 'carried' ? bp.slots * bp.stackSize : 0;
    putUnits(run.world, run.ctx, 'potato', full - 2, 'backpack', NO_TILE, 1, 1);
    depositOutput(run.world, run.ctx, 'potato', 4, 77, 5);
    expect(units(run.world, 'potato', 'backpack')).toBe(full);
    expect(units(run.world, 'potato', 'ground')).toBe(2);
    expect(ofType(run.ctx.events, STORAGE_EVENTS.dropped)[0]?.actors).toEqual([
      storageTables(DRY).itemOrder.indexOf('potato'),
      2,
      77,
    ]);
  });

  it('mueve primero lo más viejo y conserva su frescura', () => {
    const run = setup();
    putUnits(run.world, run.ctx, 'wheat', 2, 'backpack', NO_TILE, 1, 0.3);
    putUnits(run.world, run.ctx, 'wheat', 2, 'backpack', NO_TILE, 2, 0.9);
    run.step(1, move('backpack', 'silo', 'wheat', 2));
    const s = run.world.storage;
    const silo = s.storeIds.indexOf('silo') + 1;
    const i = [...s.store.subarray(0, s.count)].indexOf(silo);
    expect(s.origin[i]).toBe(1);
    expect(units(run.world, 'wheat', 'backpack')).toBe(2);
  });

  it('recoge del suelo cuando el jugador está junto al tile', () => {
    const run = setup({ x: 2, y: 2 });
    const tile = 2 * DRY.terrain.width + 2;
    putUnits(run.world, run.ctx, 'tomato', 3, 'ground', tile, 1, 1);
    run.step(1, move('ground', 'backpack', 'tomato', 3, 2, 2));
    expect(units(run.world, 'tomato', 'backpack')).toBe(3);
    expect(units(run.world, 'tomato', 'ground')).toBe(0);
  });

  it('recoge todos los objetos del montón cuando se pide pickup junto al tile', () => {
    const run = setup({ x: 2, y: 2 });
    const tile = 2 * DRY.terrain.width + 2;
    putUnits(run.world, run.ctx, 'tomato', 3, 'ground', tile, 1, 1);
    putUnits(run.world, run.ctx, 'wheat', 2, 'ground', tile, 2, 1);
    run.step(1, { type: 'pickup', x: 2, y: 2, tool: 'hands' });
    expect([units(run.world, 'tomato', 'backpack'), units(run.world, 'wheat', 'backpack')]).toEqual([3, 2]);
    expect(units(run.world, 'tomato', 'ground') + units(run.world, 'wheat', 'ground')).toBe(0);
    expect(ofType(run.events, STORAGE_EVENTS.moved)).toHaveLength(2);
  });

  it('rechaza pickup cuando no hay nada en el suelo del tile', () => {
    const run = setup({ x: 2, y: 2 });
    run.step(1, { type: 'pickup', x: 2, y: 2, tool: 'hands' });
    expect(ofType(run.events, STORAGE_EVENTS.rejected)[0]?.actors[0]).toBe(STORAGE_REJECT.notEnough);
  });

  it('rechaza con su motivo cuando el movimiento no es posible', () => {
    const run = setup();
    putUnits(run.world, run.ctx, 'tomato', 2, 'backpack', NO_TILE, 1, 1);
    putUnits(run.world, run.ctx, 'wheat', 2, 'backpack', NO_TILE, 1, 1);
    const reasons = (): number[] => ofType(run.events, STORAGE_EVENTS.rejected).map((e) => e.actors[0] ?? -1);
    run.step(1, move('backpack', 'silo', 'tomato', 1));
    run.step(1, move('backpack', 'silo', 'wheat', 5));
    run.step(1, move('backpack', 'granero', 'wheat', 1));
    run.step(1, move('backpack', 'silo', 'oro', 1));
    run.world.player.x = 30;
    run.step(1, move('backpack', 'silo', 'wheat', 1));
    expect(reasons()).toEqual([
      STORAGE_REJECT.notAccepted,
      STORAGE_REJECT.notEnough,
      STORAGE_REJECT.unknownStore,
      STORAGE_REJECT.unknownItem,
      STORAGE_REJECT.outOfReach,
    ]);
  });

  it('mover nunca duplica ni pierde unidades y la frescura queda en (0, 1]', () => {
    const stores = ['backpack', 'silo', 'cellar'];
    const items = ['wheat', 'sunflower', 'potato', 'tomato'];
    const step = fc.record({
      from: fc.constantFrom(...stores),
      to: fc.constantFrom(...stores),
      item: fc.constantFrom(...items),
      qty: fc.integer({ min: 0, max: 30 }),
      wait: fc.integer({ min: 0, max: 30 }),
    });
    fc.assert(
      fc.property(fc.array(step, { maxLength: 25 }), (steps) => {
        const run = setup({ x: 2, y: 2 });
        for (const it of items) putUnits(run.world, run.ctx, it, 4, 'backpack', NO_TILE, 1, 1);
        const total = (): number =>
          items.reduce((a, it) => a + stores.reduce((b, st) => b + units(run.world, it, st), 0), 0);
        const before = total();
        let spoiled = 0;
        for (const st of steps) {
          run.step(1 + st.wait, move(st.from, st.to, st.item, st.qty));
        }
        for (const e of ofType(run.events, STORAGE_EVENTS.spoiled)) spoiled += e.actors[1] ?? 0;
        expect(total() + spoiled).toBe(before);
        const s = run.world.storage;
        for (let i = 0; i < s.count; i++) {
          expect((s.freshness[i] ?? 0) > 0 && (s.freshness[i] ?? 0) <= 1).toBe(true);
          expect(s.qty[i]).toBeGreaterThan(0);
        }
      }),
      { numRuns: 60 },
    );
  });

  it('conserva las pilas cuando se guarda y se carga', () => {
    const run = setup();
    putUnits(run.world, run.ctx, 'wheat', 7, 'silo', NO_TILE, 3, 0.8);
    putUnits(run.world, run.ctx, 'tomato', 2, 'ground', 130, 4, 0.5);
    const loaded = deserialize(serialize(run.world));
    if (loaded.ok) createCtx(loaded.world, run.ctx.content); // como al cargar: rehace lo sólido de los solares
    expect(loaded.ok && loaded.world).toEqual(run.world);
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks con el mismo guion', () => {
    const once = (): number => {
      const run = setup();
      putUnits(run.world, run.ctx, 'wheat', 10, 'backpack', NO_TILE, 1, 1);
      putUnits(run.world, run.ctx, 'tomato', 4, 'backpack', NO_TILE, 2, 1);
      run.step(500, move('backpack', 'silo', 'wheat', 6));
      run.step(500, move('backpack', 'cellar', 'tomato', 4));
      return hashWorld(run.world);
    };
    expect(once()).toBe(once());
    expect(once()).toBe(GOLDEN_STORAGE);
  });
});
