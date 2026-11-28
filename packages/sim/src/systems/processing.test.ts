import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { ticksPerHour } from '../core/calendar';
import type { Command } from '../core/commands';
import type { SimEvent } from '../core/events';
import { hashWorld } from '../core/hash';
import { deserialize, serialize } from '../core/serialize';
import { createCtx, SYSTEMS, tick, type SimContent, type TickCtx } from '../tick';
import { NO_TILE, unitsOf } from '../world/storage';
import { applyCommand, type World } from '../world/world';
import { PROCESS_EVENTS } from './processing';
import { PROCESS_REJECT } from './processing-commands';
import { putUnits, STORAGE_EVENTS } from './storage-ops';

const GOLDEN_PROCESSING = 3282495898;

const C = TEST_CONTENT;
const HOUR = ticksPerHour(C.config.ticksPerDay);
const at = (station: string): { x: number; y: number } => {
  const [x, y] = C.stations[station]?.position ?? [0, 0];
  return { x, y };
};
const tileOf = (station: string): number => at(station).y * C.terrain.width + at(station).x;

type Run = { world: World; ctx: TickCtx; events: SimEvent[]; step: (n: number, cmd?: Command) => void };

function setup(station: string, content: SimContent = C): Run {
  const world = worldWith({ player: at(station) });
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

const give = (run: Run, item: string, qty: number): number =>
  putUnits(run.world, run.ctx, item, qty, 'backpack', NO_TILE, 1, 0.4);
const has = (run: Run, item: string, store = 'backpack', tile = NO_TILE): number =>
  unitsOf(run.world.storage, item, store, tile);
const ofType = (events: SimEvent[], type: string): SimEvent[] => events.filter((e) => e.type === type);
const process = (station: string, recipe: string): Command => ({ type: 'process', station, recipe });

describe('processing', () => {
  for (const recipe of Object.values(C.recipes)) {
    it(`${recipe.id}: consume las entradas y da la salida fresca a las ${recipe.hours} h`, () => {
      const run = setup(recipe.station);
      for (const input of recipe.inputs) give(run, input.item, input.qty + 1);
      run.step(recipe.hours * HOUR, process(recipe.station, recipe.id));
      for (const input of recipe.inputs) expect(has(run, input.item)).toBe(1);
      expect(has(run, recipe.output.item)).toBe(0);
      run.step(1);
      expect(has(run, recipe.output.item)).toBe(recipe.output.qty);
      const [started] = ofType(run.events, PROCESS_EVENTS.started);
      const [done] = ofType(run.events, PROCESS_EVENTS.done);
      expect(done?.cause).toBe(started?.id);
      expect(ofType(run.events, STORAGE_EVENTS.stored)[0]?.cause).toBe(done?.id);
      const s = run.world.storage;
      const out = s.itemIds.indexOf(recipe.output.item) + 1;
      expect(s.freshness[[...s.item.subarray(0, s.count)].indexOf(out)]).toBe(1);
      expect(run.world.processing.count).toBe(0);
    });

    it(`${recipe.id}: la salida vale más que las entradas, por unidad y en total`, () => {
      const out = C.items[recipe.output.item]?.baseValue ?? 0;
      const inputs = recipe.inputs.map((i) => ({ value: C.items[i.item]?.baseValue ?? Infinity, qty: i.qty }));
      expect(out).toBeGreaterThan(Math.max(...inputs.map((i) => i.value)));
      expect(out * recipe.output.qty).toBeGreaterThan(inputs.reduce((a, i) => a + i.value * i.qty, 0));
    });
  }

  it('sube el valor por unidad en cada paso de las dos cadenas', () => {
    const value = (id: string): number => C.items[id]?.baseValue ?? 0;
    for (const chain of [
      ['sunflower', 'oil', 'biodiesel'],
      ['wheat', 'flour', 'bread'],
    ]) {
      const values = chain.map(value);
      expect(values).toEqual([...values].sort((a, b) => a - b));
      expect(new Set(values).size).toBe(values.length);
    }
  });

  it('deja la salida en el suelo de la estación cuando el jugador se fue', () => {
    const run = setup('press');
    give(run, 'sunflower', 4);
    run.step(1, process('press', 'press-oil'));
    run.world.player.x = 40;
    run.step(2 * HOUR);
    expect(has(run, 'oil')).toBe(0);
    expect(has(run, 'oil', 'ground', tileOf('press'))).toBe(1);
  });

  it('rechaza con su motivo cuando no se puede procesar', () => {
    const run = setup('press');
    give(run, 'sunflower', 8);
    const reasons = (): number[] => ofType(run.events, PROCESS_EVENTS.rejected).map((e) => e.actors[0] ?? -1);
    run.step(1, process('yunque', 'press-oil'));
    run.step(1, process('press', 'fundir-oro'));
    run.step(1, process('press', 'bake-bread'));
    run.step(1, process('press', 'mill-flour'));
    run.step(1, process('press', 'press-oil'));
    run.step(1, process('press', 'press-oil'));
    run.world.player.x = 40;
    run.step(1, process('press', 'press-oil'));
    expect(reasons()).toEqual([
      PROCESS_REJECT.unknownStation,
      PROCESS_REJECT.unknownRecipe,
      PROCESS_REJECT.wrongStation,
      PROCESS_REJECT.missingInputs,
      PROCESS_REJECT.busy,
      PROCESS_REJECT.outOfReach,
    ]);
    expect(has(run, 'sunflower')).toBe(4);
  });

  it('el biodiésel no caduca', () => {
    const run = setup('press');
    give(run, 'biodiesel', 1);
    run.step(C.config.ticksPerDay * 3);
    expect(run.world.storage.freshness[0]).toBeCloseTo(0.4);
  });

  it('conserva el trabajo en curso cuando se guarda y se carga', () => {
    const run = setup('press');
    give(run, 'sunflower', 4);
    run.step(1, process('press', 'press-oil'));
    const loaded = deserialize(serialize(run.world));
    if (loaded.ok) createCtx(loaded.world, run.ctx.content); // como al cargar: rehace lo sólido de los solares
    expect(loaded.ok && loaded.world).toEqual(run.world);
    expect(run.world.processing.count).toBe(1);
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks con el mismo guion', () => {
    const once = (): number => {
      const run = setup('press');
      give(run, 'sunflower', 8);
      give(run, 'wheat', 3);
      run.step(300, process('press', 'press-oil'));
      run.step(300, process('press', 'press-oil'));
      run.step(400, process('press', 'refine-biodiesel'));
      return hashWorld(run.world);
    };
    expect(once()).toBe(once());
    expect(once()).toBe(GOLDEN_PROCESSING);
  });

  it('el banco suena cada noise.everyTicks mientras trabaja, con el process.started como causa', () => {
    const real = C.stations['workbench'];
    if (real?.noise === undefined) throw new Error('falta el banco con ruido');
    // Con los días cortos del test un trabajo dura pocos ticks: el banco golpea cada tick.
    const noise = { ...real.noise, everyTicks: 1 };
    const bench = { ...real, noise };
    const run = setup('workbench', { ...C, stations: { ...C.stations, workbench: bench } });
    give(run, 'firewood', 1);
    const heard: number[] = [];
    run.step(1, process('workbench', 'saw-planks'));
    const started = ofType(run.events, PROCESS_EVENTS.started)[0];
    if (started === undefined) throw new Error('no empezó');
    const f = run.world.fields;
    const hours = C.recipes['saw-planks']?.hours ?? 0;
    for (let t = 1; t < hours * HOUR; t++) {
      run.step(1);
      for (let k = 0; k < f.soundCount; k++) {
        if ((f.soundAge[k] ?? 0) === 1 && f.soundCause[k] === started.id) heard.push(run.world.tick);
      }
    }
    expect(hours * HOUR).toBeGreaterThan(2);
    expect(heard.length).toBe(Math.floor((hours * HOUR - 1) / noise.everyTicks));
    expect(heard[1]! - heard[0]!).toBe(noise.everyTicks);
    expect(f.soundX[0]).toBeCloseTo(bench.position[0] + 0.5);
  });

  it('la cocina trabaja en silencio', () => {
    const recipe = Object.values(C.recipes).find((r) => r.station === 'kitchen');
    if (recipe === undefined) throw new Error('falta una receta de cocina');
    const run = setup('kitchen');
    for (const input of recipe.inputs) give(run, input.item, input.qty);
    run.step(1, process('kitchen', recipe.id));
    let loud = 0;
    for (let t = 0; t < HOUR; t++) {
      run.step(1);
      loud += run.world.fields.soundCount;
    }
    expect(loud).toBe(0);
  });
});
