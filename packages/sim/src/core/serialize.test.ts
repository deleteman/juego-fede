import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { runTicks, worldWith } from '../../tests/builders';
import { applyCommand, type World } from '../world/world';
import { hashWorld } from './hash';
import { deserialize, serialize } from './serialize';

function roundTrip(world: World): World {
  const result = deserialize(serialize(world));
  if (!result.ok) throw new Error(result.reason);
  return result.world;
}

const worldArb = fc
  .record({
    seed: fc.integer({ min: 0, max: 0xffffffff }),
    tick: fc.integer({ min: 0, max: 0xffffffff }),
    nextEventId: fc.integer({ min: 0, max: 0xffffffff }),
    streams: fc.dictionary(
      fc.stringMatching(/^[a-z.]{1,24}$/),
      fc.array(fc.integer({ min: 0, max: 0xffffffff }), { minLength: 4, maxLength: 4 }),
    ),
    commands: fc.nat({ max: 20 }),
  })
  .map(({ seed, tick, nextEventId, streams, commands }): World => {
    const world = worldWith({ seed, tick });
    world.nextEventId = nextEventId;
    for (const [name, words] of Object.entries(streams)) world.rng.set(name, Uint32Array.from(words));
    for (let i = 0; i < commands; i++) applyCommand(world, { type: 'noop' });
    return world;
  });

describe('serialize', () => {
  it('conserva el World completo cuando se guarda y se carga', () => {
    const world = runTicks(7, 50);
    applyCommand(world, { type: 'noop' });
    expect(roundTrip(world)).toEqual(world);
  });

  it('hace la ida y vuelta idéntica cuando el World es cualquiera', () => {
    fc.assert(
      fc.property(worldArb, (world) => {
        const back = roundTrip(world);
        expect(back).toEqual(world);
        expect(hashWorld(back)).toBe(hashWorld(world));
      }),
    );
  });

  it('da el mismo binario cuando las secuencias se crearon en otro orden', () => {
    const a = worldWith();
    a.rng.set('farm', Uint32Array.of(1, 2, 3, 4)).set('zombies', Uint32Array.of(5, 6, 7, 8));
    const b = worldWith();
    b.rng.set('zombies', Uint32Array.of(5, 6, 7, 8)).set('farm', Uint32Array.of(1, 2, 3, 4));
    expect(hashWorld(a)).toBe(hashWorld(b));
  });

  it('rechaza el guardado cuando la versión es desconocida', () => {
    const buf = serialize(worldWith());
    new DataView(buf).setUint16(4, 999, true);
    expect(deserialize(buf)).toEqual({ ok: false, reason: 'versión de guardado desconocida: 999' });
  });

  it('rechaza el guardado cuando el magic no coincide', () => {
    const buf = serialize(worldWith());
    new DataView(buf).setUint32(0, 0, true);
    expect(deserialize(buf).ok).toBe(false);
  });

  it('rechaza el guardado cuando está truncado o le sobran bytes', () => {
    const buf = serialize(runTicks(7, 10));
    expect(deserialize(buf.slice(0, buf.byteLength - 3))).toEqual({ ok: false, reason: 'guardado truncado' });
    const longer = new Uint8Array(buf.byteLength + 1);
    longer.set(new Uint8Array(buf));
    expect(deserialize(longer.buffer).ok).toBe(false);
  });
});
