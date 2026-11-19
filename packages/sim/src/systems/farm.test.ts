import { describe, expect, it } from 'vitest';
import type { WeatherSeason } from '@barbecho/content';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { ticksPerHour } from '../core/calendar';
import type { Command } from '../core/commands';
import type { SimEvent } from '../core/events';
import { hashWorld } from '../core/hash';
import { createCtx, SYSTEMS, tick, type SimContent } from '../tick';
import { applyCommand, type World } from '../world/world';
import { FARM_EVENTS, WITHER } from './farm';
import { REJECT } from './farm-commands';
import { farmTables } from './farm-tables';

const GOLDEN_FARM = 2622379372; // 2.5c1: el agua que no cabe en el suelo queda en charcos

/** TEST_CONTENT sin lluvia ni viento: la humedad solo depende del suelo, el sol y el riego. */
const dry = (w: WeatherSeason): WeatherSeason => ({ ...w, rainStart: 0, rainStop: 1, windShift: 0 });
const CONTENT: SimContent = {
  ...TEST_CONTENT,
  weather: {
    spring: dry(TEST_CONTENT.weather.spring),
    summer: dry(TEST_CONTENT.weather.summer),
    autumn: dry(TEST_CONTENT.weather.autumn),
    winter: dry(TEST_CONTENT.weather.winter),
  },
};
const { ticksPerDay: TPD, daysPerSeason: DPS } = CONTENT.config;
const HOUR = ticksPerHour(TPD);
const SEASON_INDEX = { spring: 0, summer: 1, autumn: 2, winter: 3 } as const;

/** Primer tile labrable a pleno sol, para plantar sin sombra. */
function sunnyTile(): { x: number; y: number } {
  const t = farmTables(CONTENT);
  const { width, shade } = CONTENT.terrain;
  for (let i = 0; i < width * CONTENT.terrain.height; i++) {
    if (t.tillable[i] === 1 && (shade[i] ?? 1) === 0) return { x: i % width, y: Math.floor(i / width) };
  }
  throw new Error('el mapa no tiene tiles labrables al sol');
}

type Run = { world: World; events: SimEvent[]; step: (ticks: number, each?: (w: World) => Command | null) => void };

/** World con el jugador sobre `tile`, en el primer tick de `season`. */
function farmAt(tile: { x: number; y: number }, season = 0): Run {
  const world = worldWith({ tick: season * DPS * TPD, player: tile });
  const ctx = createCtx(world, CONTENT);
  const events: SimEvent[] = [];
  return {
    world,
    events,
    step(ticks, each) {
      for (let k = 0; k < ticks; k++) {
        const cmd = each?.(world) ?? null;
        if (cmd !== null) applyCommand(world, cmd);
        tick(world, ctx, SYSTEMS);
        events.push(...ctx.events);
      }
    },
  };
}

const ofType = (events: SimEvent[], type: string): SimEvent[] => events.filter((e) => e.type === type);

describe('farm', () => {
  for (const id of CONTENT.cropOrder) {
    const crop = CONTENT.crops[id];
    if (crop === undefined) continue;
    const season = SEASON_INDEX[crop.seasons[0] ?? 'spring'];

    it(`${id}: labrar, sembrar, regar y cosechar cuando se cuida en su estación`, () => {
      const tile = sunnyTile();
      const i = tile.y * CONTENT.terrain.width + tile.x;
      const run = farmAt(tile, season);
      const [lo, hi] = CONTENT.farm.waterBands[crop.water];
      run.step(1, () => ({ type: 'till', ...tile, tool: 'shovel' }));
      run.step(1, () => ({ type: 'plant', ...tile, crop: id, tool: 'hands' }));
      // Riega al empezar cada hora si la humedad baja a la parte baja de su banda; cosecha en cuanto está listo.
      run.step((crop.growthDays + 2) * TPD, (w) =>
        (w.farm.crop[i] ?? 0) === 0
          ? null
          : (w.farm.growth[i] ?? 0) >= 1
            ? { type: 'harvest', ...tile, tool: 'hands' }
            : w.tick % HOUR === 0 && (w.farm.moisture[i] ?? 0) < lo + (hi - lo) * 0.2
              ? { type: 'water', ...tile, tool: 'hands' }
              : null,
      );
      const [ready] = ofType(run.events, FARM_EVENTS.ready);
      const [planted] = ofType(run.events, FARM_EVENTS.planted);
      expect(ready?.cause).toBe(planted?.id);
      // growthDays días de luz con agua en banda, más el margen del día en que se siembra.
      expect((ready?.tick ?? Infinity) - (planted?.tick ?? 0)).toBeLessThanOrEqual((crop.growthDays + 1) * TPD);
      const [harvest] = ofType(run.events, FARM_EVENTS.harvested);
      expect(harvest?.actors).toEqual([i, CONTENT.cropOrder.indexOf(id), crop.yield]);
      expect(run.world.farm.crop[i]).toBe(0);
      expect(run.world.farm.tilled[i]).toBe(1);
    });

    it(`${id}: se seca cuando nadie lo riega y no llueve`, () => {
      const tile = sunnyTile();
      const run = farmAt(tile, season);
      run.step(1, () => ({ type: 'till', ...tile, tool: 'shovel' }));
      run.step(1, () => ({ type: 'plant', ...tile, crop: id, tool: 'hands' }));
      run.step(Math.min(DPS - 1, 8) * TPD);
      const [withered] = ofType(run.events, FARM_EVENTS.withered);
      expect(withered?.actors[2]).toBe(WITHER.drought);
      expect(withered?.cause).toBe(ofType(run.events, FARM_EVENTS.planted)[0]?.id);
      expect(ofType(run.events, FARM_EVENTS.ready)).toEqual([]);
    });
  }

  it('muere al empezar una estación que no es la suya, con la estación como causa', () => {
    const tile = sunnyTile();
    const run = farmAt(tile, SEASON_INDEX.summer);
    run.step((DPS - 1) * TPD); // último día del verano
    run.step(1, () => ({ type: 'till', ...tile, tool: 'shovel' }));
    run.step(1, () => ({ type: 'plant', ...tile, crop: 'tomato', tool: 'hands' }));
    run.step(TPD);
    const [withered] = ofType(run.events, FARM_EVENTS.withered);
    const seasons = ofType(run.events, 'season.start');
    expect(withered?.actors[2]).toBe(WITHER.season);
    expect(withered?.cause).toBe(seasons.at(-1)?.id);
  });

  it('se pudre en la planta cuando nadie lo cosecha, y antes con el calor del verano', () => {
    const tile = sunnyTile();
    const i = tile.y * CONTENT.terrain.width + tile.x;
    const ripeDays = CONTENT.crops['sunflower']?.ripeDays ?? 0;
    const hoursFor = (season: number): number => {
      const run = farmAt(tile, season);
      run.step(1, () => ({ type: 'till', ...tile, tool: 'shovel' }));
      run.step(1, () => ({ type: 'plant', ...tile, crop: 'sunflower', tool: 'hands' }));
      run.world.farm.growth[i] = 1; // ya listo
      run.step(Math.ceil(ripeDays * 4) * TPD);
      const [rot] = ofType(run.events, FARM_EVENTS.withered);
      expect(rot?.actors[2]).toBe(WITHER.overripe);
      expect(rot?.cause).toBe(ofType(run.events, FARM_EVENTS.planted)[0]?.id);
      expect(run.world.farm.tilled[i]).toBe(2);
      return ((rot?.tick ?? 0) - season * DPS * TPD) / HOUR;
    };
    const heat = CONTENT.farm.ripeHeat;
    expect(hoursFor(SEASON_INDEX.summer)).toBeCloseTo((ripeDays * (TPD / HOUR)) / heat.summer, -1);
    expect(hoursFor(SEASON_INDEX.summer)).toBeLessThan(hoursFor(SEASON_INDEX.spring));
  });

  it('cosecha con la frescura que le quedaba en la planta cuando se cosecha tarde', () => {
    const tile = sunnyTile();
    const i = tile.y * CONTENT.terrain.width + tile.x;
    const run = farmAt(tile, SEASON_INDEX.summer);
    run.step(1, () => ({ type: 'till', ...tile, tool: 'shovel' }));
    run.step(1, () => ({ type: 'plant', ...tile, crop: 'tomato', tool: 'hands' }));
    run.world.farm.growth[i] = 1.4; // le queda 0,6
    run.step(1, () => ({ type: 'harvest', ...tile, tool: 'hands' }));
    const s = run.world.storage;
    expect(s.count).toBe(1);
    expect(s.freshness[0]).toBeCloseTo(0.6, 2);
  });

  it('deja restos que piden volver a labrar cuando un cultivo se marchita', () => {
    const tile = sunnyTile();
    const i = tile.y * CONTENT.terrain.width + tile.x;
    const run = farmAt(tile, SEASON_INDEX.summer);
    run.step((DPS - 1) * TPD);
    run.step(1, () => ({ type: 'till', ...tile, tool: 'shovel' }));
    run.step(1, () => ({ type: 'plant', ...tile, crop: 'tomato', tool: 'hands' }));
    run.step(TPD);
    expect(run.world.farm.tilled[i]).toBe(2);
    run.step(1, () => ({ type: 'plant', ...tile, crop: 'tomato', tool: 'hands' }));
    run.step(1, () => ({ type: 'water', ...tile, tool: 'hands' }));
    const rejected = ofType(run.events, FARM_EVENTS.rejected).map((e) => e.actors[0]);
    expect(rejected).toEqual([REJECT.notTilled, REJECT.notTilled]);
    run.step(1, () => ({ type: 'till', ...tile, tool: 'shovel' }));
    expect(run.world.farm.tilled[i]).toBe(1);
    expect(ofType(run.events, FARM_EVENTS.tilled).map((e) => e.actors[1])).toEqual([0, 1]);
  });

  it('rechaza con su motivo cuando la acción no es posible', () => {
    const tile = sunnyTile();
    const run = farmAt(tile, SEASON_INDEX.spring);
    const reasons = (): number[] => ofType(run.events, FARM_EVENTS.rejected).map((e) => e.actors[0] ?? -1);
    run.step(1, () => ({ type: 'plant', ...tile, crop: 'wheat', tool: 'hands' }));
    run.step(1, () => ({ type: 'till', x: tile.x + 3, y: tile.y, tool: 'shovel' }));
    run.step(1, () => ({ type: 'till', x: -1, y: 0, tool: 'shovel' }));
    run.step(1, () => ({ type: 'till', ...tile, tool: 'shovel' }));
    run.step(1, () => ({ type: 'till', ...tile, tool: 'shovel' }));
    run.step(1, () => ({ type: 'plant', ...tile, crop: 'tomato', tool: 'hands' }));
    run.step(1, () => ({ type: 'plant', ...tile, crop: 'banana', tool: 'hands' }));
    run.step(1, () => ({ type: 'harvest', ...tile, tool: 'hands' }));
    expect(reasons()).toEqual([
      REJECT.notTilled,
      REJECT.outOfReach,
      REJECT.outOfBounds,
      REJECT.alreadyTilled,
      REJECT.outOfSeason,
      REJECT.unknownCrop,
      REJECT.notReady,
    ]);
  });

  it('rechaza labrar cuando en el tile ha brotado un nodo de micelio', () => {
    const tile = sunnyTile();
    const run = farmAt(tile, SEASON_INDEX.spring);
    const m = run.world.mycelium;
    m.nodeTile[m.nodeCount++] = tile.y * run.world.farm.width + tile.x;
    run.step(1, () => ({ type: 'till', ...tile, tool: 'shovel' }));
    expect(ofType(run.events, FARM_EVENTS.rejected).map((e) => e.actors[0])).toEqual([REJECT.node]);
  });

  it('no deja labrar cuando el tile está bajo una copa o es la base de un árbol', () => {
    const t = farmTables(CONTENT);
    const { covered, blocked, soil } = CONTENT.terrain;
    const meadow = CONTENT.soilOrder.indexOf(CONTENT.farm.defaultSoil);
    const under = covered.findIndex((c, i) => c === 1 && soil[i] === meadow);
    const trunk = blocked.findIndex((b, i) => b === 1 && soil[i] === meadow);
    expect(under).toBeGreaterThanOrEqual(0);
    expect(t.tillable[under]).toBe(0);
    expect(t.tillable[trunk]).toBe(0);
  });

  it('no crece cuando la sombra supera lo que tolera', () => {
    const t = farmTables(CONTENT);
    const { width, shade } = CONTENT.terrain;
    const tol = CONTENT.farm.shadeTolerance.high;
    const i = [...shade.keys()].find((k) => t.tillable[k] === 1 && (shade[k] ?? 0) > tol) ?? -1;
    expect(i).toBeGreaterThanOrEqual(0);
    const tile = { x: i % width, y: Math.floor(i / width) };
    const run = farmAt(tile, SEASON_INDEX.summer);
    run.step(1, () => ({ type: 'till', ...tile, tool: 'shovel' }));
    run.step(1, () => ({ type: 'plant', ...tile, crop: 'tomato', tool: 'hands' }));
    run.step(2 * TPD, (w) => (w.tick % HOUR === 0 ? { type: 'water', ...tile, tool: 'hands' } : null));
    expect(run.world.farm.growth[i]).toBe(0);
  });

  it('mantiene la humedad en [0, 1] cuando llueve y se riega sin parar', () => {
    const tile = sunnyTile();
    const run = farmAt(tile);
    run.step(1, () => ({ type: 'till', ...tile, tool: 'shovel' }));
    run.step(3 * TPD, () => ({ type: 'water', ...tile, tool: 'hands' }));
    for (const m of run.world.farm.moisture) expect(m >= 0 && m <= 1).toBe(true);
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks con el mismo guion', () => {
    const once = (): number => {
      const tile = sunnyTile();
      const run = farmAt(tile);
      run.step(1, () => ({ type: 'till', ...tile, tool: 'shovel' }));
      run.step(1, () => ({ type: 'plant', ...tile, crop: 'wheat', tool: 'hands' }));
      run.step(998, (w) => (w.tick % 50 === 0 ? { type: 'water', ...tile, tool: 'hands' } : null));
      return hashWorld(run.world);
    };
    expect(once()).toBe(once());
    expect(once()).toBe(GOLDEN_FARM);
  });
});
