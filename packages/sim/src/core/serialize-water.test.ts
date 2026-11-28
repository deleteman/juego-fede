import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { projectilesBytes } from './serialize-projectiles';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { emptyFarm } from '../world/farm';
import { createWeather, NO_EVENT } from '../world/world';
import { BODY_BYTES, COMBAT_BYTES, deserialize, serialize } from './serialize';
import { readWater, waterBytes, writeWater } from './serialize-water';
import { sitesBytes } from './serialize-sites';
import { trapsBytes } from './serialize-traps';
import { corpsesBytes } from './serialize-corpses';
import { treesBytes } from './serialize-trees';

const n = TEST_CONTENT.terrain.width * TEST_CONTENT.terrain.height;

describe('serialize-water', () => {
  it('conserva charcos, horas bajo el agua, episodio y la lluvia como causa cuando se escribe y se lee', () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.integer({ min: 0, max: n - 1 }), fc.float({ min: 0, max: 1, noNaN: true })), {
          maxLength: 40,
        }),
        fc.nat(),
        fc.nat(),
        fc.nat(),
        (tiles, rain, episode, peak) => {
          const world = worldWith();
          for (const [i, d] of tiles) {
            world.farm.puddle[i] = d;
            world.farm.soakHours[i] = i % 256;
          }
          world.weather.rainEvent = rain;
          world.farm.puddleEvent = episode;
          world.farm.puddlePeak = peak;
          const result = deserialize(serialize(world));
          if (!result.ok) throw new Error(result.reason);
          expect(result.world.farm.puddle).toEqual(world.farm.puddle);
          expect(result.world.farm.soakHours).toEqual(world.farm.soakHours);
          expect([result.world.weather.rainEvent, result.world.farm.puddleEvent, result.world.farm.puddlePeak]).toEqual(
            [rain, episode, peak],
          );
        },
      ),
      { numRuns: 30 },
    );
  });

  it('migra un guardado v12 sin charcos ni lluvia como causa', () => {
    const world = worldWith();
    world.farm.puddle[3] = 0.4;
    world.weather.rainEvent = 9;
    const full = serialize(world);
    const water =
      waterBytes(world.farm) +
      COMBAT_BYTES +
      BODY_BYTES +
      projectilesBytes(world.projectiles) +
      treesBytes(world.trees) +
      sitesBytes(world.sites) +
      trapsBytes(world.traps) +
      corpsesBytes(world.corpses); // v12 tampoco tenía el bloque combat, que va detrás
    // Tras ellos solo quedan las secuencias de rng (vacías: u16) y los comandos (u32).
    const at = full.byteLength - 2 - 4 - water;
    const src = new Uint8Array(full);
    const out = new Uint8Array(full.byteLength - water);
    out.set(src.subarray(0, at));
    out.set(src.subarray(at + water), at);
    new DataView(out.buffer).setUint16(4, 12, true);
    const result = deserialize(out.buffer);
    if (!result.ok) throw new Error(result.reason);
    expect(result.world.farm.puddle.every((d) => d === 0)).toBe(true);
    expect(result.world.farm.puddleEvent).toBe(NO_EVENT);
    expect(result.world.weather.rainEvent).toBe(NO_EVENT);
  });

  it('rechaza un bloque water de otro tamaño que la granja', () => {
    const farm = emptyFarm(2, 2);
    const view = new DataView(new ArrayBuffer(waterBytes(farm)));
    writeWater(view, 0, farm, createWeather());
    expect(() => readWater(view, 0, emptyFarm(3, 1), createWeather())).toThrow(RangeError);
  });
});
