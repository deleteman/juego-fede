import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { createCtx, tick } from '../tick';
import { removeAgent, spawnAgent } from '../world/agents';
import { createZombies, emptyZombies } from '../world/zombies';
import { readZombies, writeZombies, zombiesBytes } from './serialize-zombies';
import { deserialize, serialize } from './serialize';

const coord = fc.double({ min: 0, max: 64, noNaN: true });

/** Guardado v8: el actual sin el bloque zombies, que va justo antes de las secuencias de rng. */
function asV8(buf: ArrayBuffer, zombieBytes: number, zombiesAt: number): ArrayBuffer {
  const src = new Uint8Array(buf);
  const out = new Uint8Array(buf.byteLength - zombieBytes);
  out.set(src.subarray(0, zombiesAt));
  out.set(src.subarray(zombiesAt + zombieBytes), zombiesAt);
  new DataView(out.buffer).setUint16(4, 8, true);
  return out.buffer;
}

describe('serialize-zombies', () => {
  it('conserva filas, ids, generaciones y huecos cuando hay altas y bajas', () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(coord, coord), { maxLength: 60 }),
        fc.array(fc.nat(80), { maxLength: 30 }),
        (spawns, kills) => {
          const z = createZombies(TEST_CONTENT);
          const ids = spawns.map(([x, y]) => spawnAgent(z.agents, 0, x, y));
          for (const k of kills) removeAgent(z.agents, ids[k % Math.max(1, ids.length)] ?? -1);
          for (let i = 0; i < z.agents.count; i++) {
            z.agents.state[i] = i % 4;
            z.agents.memT[i] = i * 7;
          }
          z.seeded = 1;
          const view = new DataView(new ArrayBuffer(zombiesBytes(z)));
          expect(writeZombies(view, 0, z)).toBe(view.byteLength);
          const read = readZombies(view, 0);
          expect(read.next).toBe(view.byteLength);
          expect(read.zombies).toEqual(z);
        },
      ),
      { numRuns: 40 },
    );
  });

  it('rechaza una tabla cuyas filas y huecos no suman la capacidad', () => {
    const z = createZombies(TEST_CONTENT);
    const view = new DataView(new ArrayBuffer(zombiesBytes(z)));
    writeZombies(view, 0, z);
    view.setUint32(9, 3, true);
    expect(() => readZombies(view, 0)).toThrow(RangeError);
  });

  it('migra un guardado v8 sin zombies y siembra la población en el primer tick', () => {
    const world = worldWith();
    const full = serialize(world);
    const zBytes = zombiesBytes(world.zombies);
    // Las secuencias de rng (vacías: u16) y los comandos (u32) cierran el guardado tras el bloque zombies.
    const old = asV8(full, zBytes, full.byteLength - 2 - 4 - zBytes);
    const result = deserialize(old);
    if (!result.ok) throw new Error(result.reason);
    expect(result.world.zombies).toEqual(emptyZombies());
    const content = { ...TEST_CONTENT, zombies: { ...TEST_CONTENT.zombies, spawn: { count: 5, minDistanceTiles: 0 } } };
    const ctx = createCtx(result.world, content);
    expect(result.world.zombies.agents.capacity).toBe(content.zombies.capacity);
    tick(result.world, ctx);
    expect(result.world.zombies.agents.count).toBe(5);
  });
});
