import { describe, expect, it } from 'vitest';
import type { WeatherSeason } from '@barbecho/content';
import { contentWithWalls } from '../../tests/builders';
import { ticksPerHour } from '../core/calendar';
import type { SimEvent } from '../core/events';
import { hashWorld } from '../core/hash';
import { createCtx, tick, type SimContent, type System } from '../tick';
import { cropSlot } from '../world/farm';
import { applyCommand, createWorld, NO_EVENT, type World } from '../world/world';
import { updateFarm, WITHER } from './farm';
import { updateMovement } from './movement';
import { PUDDLE_EVENTS } from './puddles';
import { updateWeather, WEATHER_EVENTS } from './weather';

// Golden de weather + farm + movement con lluvia sin fin y el jugador cruzando, 1.000 ticks, seed 7.
const GOLDEN_PUDDLES = 4228120769;

const weatherAll = (f: (w: WeatherSeason) => WeatherSeason, c: SimContent): SimContent['weather'] => ({
  spring: f(c.weather.spring),
  summer: f(c.weather.summer),
  autumn: f(c.weather.autumn),
  winter: f(c.weather.winter),
});

/** Una fila de 4 tiles: pradera (drena 0,03), tierra (0,04), grava (0,12), pradera; `hollow` marca hondonadas. */
function strip(rain: boolean, hollow = [0, 0, 0, 0]): SimContent {
  const base = contentWithWalls(4, 1, []);
  const s = (id: string): number => base.soilOrder.indexOf(id);
  const soil = [s('meadow'), s('loam'), s('gravel'), s('meadow')];
  const zeros = [0, 0, 0, 0];
  return {
    ...base,
    terrain: { ...base.terrain, soil, shade: zeros, hollow },
    weather: weatherAll((w) => ({ ...w, rainStart: rain ? 1 : 0, rainStop: rain ? 0 : 1, windShift: 0 }), base),
  };
}
const RAIN = strip(true);
const DRY = strip(false);
const HOUR = ticksPerHour(RAIN.config.ticksPerDay);
const MEADOW = RAIN.soilOrder.indexOf('meadow');
const { minDepth, drownHours } = RAIN.farm.puddle;

type Run = { world: World; events: SimEvent[]; step: (content: SimContent, ticks: number, systems?: System[]) => void };

function run(): Run {
  const world = createWorld(7, RAIN);
  const events: SimEvent[] = [];
  return {
    world,
    events,
    step(content, ticks, systems = [updateWeather, updateFarm]) {
      const ctx = createCtx(world, content);
      for (let k = 0; k < ticks; k++) {
        tick(world, ctx, systems);
        events.push(...ctx.events);
      }
    },
  };
}

const of = (events: SimEvent[], type: string): SimEvent[] => events.filter((e) => e.type === type);

describe('puddles', () => {
  it('encharca antes donde el suelo drena peor cuando llueve sin parar', () => {
    const r = run();
    r.step(RAIN, 5 * RAIN.config.ticksPerDay);
    const p = r.world.farm.puddle;
    expect(p[0]).toBeGreaterThanOrEqual(minDepth);
    expect(p[0] ?? 0).toBeGreaterThan(p[1] ?? 0);
    expect(p[2]).toBe(0);
    expect(r.world.farm.moisture[2]).toBeLessThan(1); // la grava nunca se satura
    const [formed, ...again] = of(r.events, PUDDLE_EVENTS.formed);
    expect(again).toEqual([]); // un episodio, una línea
    expect(formed?.actors).toEqual([2, MEADOW]);
    expect(formed?.cause).toBe(of(r.events, WEATHER_EVENTS.rainStart)[0]?.id);
    expect(r.world.farm.puddleEvent).toBe(formed?.id);
  });

  it('encharca la hondonada, que recoge la escorrentía, tras unas horas de lluvia que la pradera llana bebe', () => {
    const r = run();
    r.step(strip(true, [0, 0, 0, 1]), 8 * HOUR);
    expect(r.world.farm.puddle[3]).toBeGreaterThanOrEqual(minDepth);
    expect(r.world.farm.puddle[0]).toBe(0);
    expect(of(r.events, PUDDLE_EVENTS.formed).map((e) => e.actors)).toEqual([[1, MEADOW]]);
    r.step(strip(false, [0, 0, 0, 1]), 3 * RAIN.config.ticksPerDay);
    expect(r.world.farm.puddle[3]).toBeLessThan(minDepth);
    expect(of(r.events, PUDDLE_EVENTS.dried).map((e) => e.actors)).toEqual([[1]]);
  });

  it('seca los charcos con sol y drenaje y lo cuenta con las casillas que cubrió cuando para de llover', () => {
    const r = run();
    r.step(RAIN, 5 * RAIN.config.ticksPerDay);
    const formed = of(r.events, PUDDLE_EVENTS.formed)[0];
    const peak = r.world.farm.puddlePeak;
    r.step(DRY, 5 * RAIN.config.ticksPerDay);
    expect(r.world.farm.puddle.every((d) => d < minDepth)).toBe(true);
    const dried = of(r.events, PUDDLE_EVENTS.dried);
    expect(dried.map((e) => [e.actors, e.cause])).toEqual([[[peak], formed?.id]]);
    expect(r.world.farm.puddleEvent).toBe(NO_EVENT);
    expect(r.world.farm.puddlePeak).toBe(0);
  });

  it('ahoga un cultivo con el charco como causa cuando pasa drownHours bajo el agua', () => {
    const r = run();
    r.step(RAIN, 5 * RAIN.config.ticksPerDay);
    const f = r.world.farm;
    f.tilled[0] = 1;
    f.crop[0] = cropSlot(f, 'wheat');
    r.step(RAIN, (drownHours - 1) * HOUR);
    expect(f.crop[0]).not.toBe(0);
    r.step(RAIN, HOUR);
    expect(f.crop[0]).toBe(0);
    const withered = of(r.events, 'crop.withered');
    expect(withered.map((e) => [e.actors[0], e.actors[2], e.cause])).toEqual([[0, WITHER.drowned, f.puddleEvent]]);
  });

  it('chapotea al entrar en un charco y calla mientras no cambia de casilla', () => {
    const r = run();
    r.step(RAIN, 5 * RAIN.config.ticksPerDay);
    const f = r.world.fields;
    const pulses = f.soundCount;
    r.world.player.x = 1.2;
    r.world.player.y = 0.5;
    applyCommand(r.world, { type: 'setMoveIntent', dx: -1, dy: 0 });
    r.step(RAIN, 1, [updateMovement]); // 1,2 → 0,7: entra en la pradera encharcada
    expect(f.soundCount).toBe(pulses + 1);
    expect(f.soundCause[pulses]).toBe(r.world.farm.puddleEvent);
    expect(f.soundLevel[pulses]).toBeCloseTo(RAIN.farm.puddle.splash);
    applyCommand(r.world, { type: 'setMoveIntent', dx: 0, dy: 0 });
    r.step(RAIN, 3, [updateMovement]);
    expect(f.soundCount).toBe(pulses + 1);
  });

  it('no chapotea al entrar en una casilla seca', () => {
    const r = run();
    r.step(DRY, 2 * HOUR);
    r.world.player.x = 1.2;
    r.world.player.y = 0.5;
    applyCommand(r.world, { type: 'setMoveIntent', dx: -1, dy: 0 });
    r.step(DRY, 1, [updateMovement]);
    expect(r.world.fields.soundCount).toBe(0);
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks con lluvia y el jugador cruzando', () => {
    const once = (): number => {
      const r = run();
      for (let t = 0; t < 1000; t++) {
        if (t % 40 === 0) applyCommand(r.world, { type: 'setMoveIntent', dx: (t / 40) % 2 === 0 ? 1 : -1, dy: 0 });
        r.step(RAIN, 1, [updateMovement, updateWeather, updateFarm]);
      }
      return hashWorld(r.world);
    };
    expect(once()).toBe(once());
    expect(once()).toBe(GOLDEN_PUDDLES);
  });
});
