import { describe, expect, it } from 'vitest';
import type { WeatherSeason } from '@barbecho/content';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { hashWorld } from '../core/hash';
import type { SimEvent } from '../core/events';
import { createCtx, tick, type SimContent } from '../tick';
import type { World } from '../world/world';
import { updateWeather, WEATHER_EVENTS } from './weather';

const GOLDEN_WEATHER = 2986547963;

/** TEST_CONTENT (ticksPerDay 100 → 4 ticks por hora) con el mismo clima en las cuatro estaciones. */
function contentWith(overrides: Partial<WeatherSeason> = {}, daysPerSeason = 2): SimContent {
  const w = TEST_CONTENT.weather;
  const all = (s: WeatherSeason): WeatherSeason => ({ ...s, ...overrides });
  return {
    ...TEST_CONTENT,
    config: { ...TEST_CONTENT.config, daysPerSeason },
    weather: { spring: all(w.spring), summer: all(w.summer), autumn: all(w.autumn), winter: all(w.winter) },
  };
}

/** Corre solo updateWeather `ticks` ticks y devuelve todos los eventos emitidos. */
function run(world: World, content: SimContent, ticks: number): SimEvent[] {
  const ctx = createCtx(world, content);
  const events: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    tick(world, ctx, [updateWeather]);
    events.push(...ctx.events);
  }
  return events;
}

const ofType = (events: SimEvent[], type: string): SimEvent[] => events.filter((e) => e.type === type);
const calm = { rainStart: 0, rainStop: 0, windShift: 0 };

describe('weather', () => {
  it('abre la primavera en el tick 0 y la guarda como causa', () => {
    const world = worldWith();
    const [first] = run(world, contentWith(calm), 1);
    expect(first).toMatchObject({ type: WEATHER_EVENTS.season, actors: [0], cause: null });
    expect(world.weather.seasonEvent).toBe(first?.id);
  });

  it('emite un amanecer y un atardecer por día a su hora cuando pasan varios días', () => {
    const events = run(worldWith(), contentWith(calm), 300);
    expect(ofType(events, WEATHER_EVENTS.dawn).map((e) => [e.tick, e.actors[0]])).toEqual([
      [25, 1],
      [125, 2],
      [225, 3],
    ]);
    expect(ofType(events, WEATHER_EVENTS.dusk).map((e) => e.tick)).toEqual([83, 183, 283]);
  });

  it('cambia de estación cada daysPerSeason días y vuelve a primavera al año', () => {
    const events = run(worldWith(), contentWith(calm, 1), 500);
    expect(ofType(events, WEATHER_EVENTS.season).map((e) => e.actors[0])).toEqual([0, 1, 2, 3, 0]);
  });

  it('empieza a llover en la primera hora cuando rainStart es 1, con la estación como causa', () => {
    const world = worldWith();
    const events = run(world, contentWith({ ...calm, rainStart: 1 }), 1);
    const [rain] = ofType(events, WEATHER_EVENTS.rainStart);
    expect(rain?.cause).toBe(world.weather.seasonEvent);
    expect(world.weather.precip).toBe(1);
  });

  it('para de llover cuando rainStop es 1 y ya llovía', () => {
    const world = worldWith({ weather: { precip: 1 } });
    run(world, contentWith({ ...calm, rainStop: 1 }), 1);
    expect(world.weather.precip).toBe(0);
  });

  it('no llueve en toda la estación cuando rainStart es 0', () => {
    const world = worldWith();
    const events = run(world, contentWith({ ...calm, windShift: 0.5 }), 200);
    expect(ofType(events, WEATHER_EVENTS.rainStart)).toEqual([]);
  });

  it('rola al único rumbo con peso cuando windShift es 1', () => {
    const world = worldWith();
    const events = run(world, contentWith({ ...calm, windShift: 1, windWeights: [0, 0, 0, 0, 0, 0, 5, 0] }), 8);
    expect(world.weather.windDir).toBe(6);
    expect(ofType(events, WEATHER_EVENTS.wind)).toHaveLength(1);
  });

  it('solo tira de su propia secuencia de azar', () => {
    const world = worldWith();
    run(world, TEST_CONTENT, 100);
    expect([...world.rng.keys()]).toEqual(['weather']);
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks', () => {
    const once = (): number => {
      const world = worldWith({ seed: 7 });
      run(world, TEST_CONTENT, 1000);
      return hashWorld(world);
    };
    expect(once()).toBe(once());
    expect(once()).toBe(GOLDEN_WEATHER);
  });
});
