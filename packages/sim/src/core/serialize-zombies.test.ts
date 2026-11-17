import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { createCtx, tick } from '../tick';
import { removeAgent, spawnAgent } from '../world/agents';
import { createZombies, emptyZombies, type Zombies } from '../world/zombies';
import { fireBytes } from './serialize-fire';
import { myceliumBytes } from './serialize-mycelium';
import { waterBytes } from './serialize-water';
import { readZombies, writeZombies, zombiesBytes } from './serialize-zombies';
import { COMBAT_BYTES, deserialize, SCHEMA_VERSION, serialize } from './serialize';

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

/** Bloque v9 de `z`: el actual sin lastHorde en la cabecera ni memC/timer/hold al final de cada fila. */
function asV9Block(z: Zombies): DataView {
  const v10 = new Uint8Array(zombiesBytes(z));
  writeZombies(new DataView(v10.buffer), 0, z);
  const out = new Uint8Array(v10.byteLength - 4 - z.agents.count * 12);
  out.set(v10.subarray(0, 13));
  let src = 17;
  let dst = 13;
  for (let i = 0; i < z.agents.count; i++, src += 46, dst += 34) out.set(v10.subarray(src, src + 34), dst);
  out.set(v10.subarray(src), dst);
  return new DataView(out.buffer);
}

/** Bloque v13 de `z`: el actual sin hold al final de cada fila. */
function asV13Block(z: Zombies): DataView {
  const cur = new Uint8Array(zombiesBytes(z));
  writeZombies(new DataView(cur.buffer), 0, z);
  const out = new Uint8Array(cur.byteLength - z.agents.count * 4);
  out.set(cur.subarray(0, 17));
  let src = 17;
  let dst = 17;
  for (let i = 0; i < z.agents.count; i++, src += 46, dst += 42) out.set(cur.subarray(src, src + 42), dst);
  out.set(cur.subarray(src), dst);
  return new DataView(out.buffer);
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
            z.agents.memC[i] = i * 3;
            z.agents.timer[i] = i * 11;
          }
          z.seeded = 1;
          z.lastHorde = 42;
          const view = new DataView(new ArrayBuffer(zombiesBytes(z)));
          expect(writeZombies(view, 0, z)).toBe(view.byteLength);
          const read = readZombies(view, 0, SCHEMA_VERSION);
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
    expect(() => readZombies(view, 0, SCHEMA_VERSION)).toThrow(RangeError);
  });

  it('migra un bloque v9 con causas, relojes y última horda a cero', () => {
    const z = createZombies(TEST_CONTENT);
    spawnAgent(z.agents, 0, 3, 4);
    spawnAgent(z.agents, 1, 5, 6);
    z.agents.memT[1] = 9;
    z.agents.memC[1] = 7;
    z.agents.timer[1] = 8;
    z.lastHorde = 5;
    const view = asV9Block(z);
    const read = readZombies(view, 0, 9);
    expect(read.next).toBe(view.byteLength);
    z.agents.memC[1] = 0;
    z.agents.timer[1] = 0;
    z.lastHorde = 0;
    expect(read.zombies).toEqual(z);
  });

  it('migra un bloque v13 con todos libres: sin aturdidos ni derribados', () => {
    const z = createZombies(TEST_CONTENT);
    spawnAgent(z.agents, 0, 3, 4);
    spawnAgent(z.agents, 1, 5, 6);
    z.agents.timer[1] = 8;
    z.agents.hold[0] = 40;
    const view = asV13Block(z);
    const read = readZombies(view, 0, 13);
    expect(read.next).toBe(view.byteLength);
    z.agents.hold[0] = 0;
    expect(read.zombies).toEqual(z);
  });

  it('migra un guardado v8 sin zombies y siembra la población en el primer tick', () => {
    const world = worldWith();
    const full = serialize(world);
    // Un v8 no tiene ni zombies ni el micelio (v11) ni el fuego (v12) que van detrás; se quitan los tres bloques.
    const zBytes =
      zombiesBytes(world.zombies) +
      myceliumBytes(world.mycelium) +
      fireBytes(world.fire) +
      waterBytes(world.farm) +
      COMBAT_BYTES;
    // Las secuencias de rng (vacías: u16) y los comandos (u32) cierran el guardado tras esos bloques.
    const old = asV8(full, zBytes, full.byteLength - 2 - 4 - zBytes);
    const result = deserialize(old);
    if (!result.ok) throw new Error(result.reason);
    expect(result.world.zombies).toEqual(emptyZombies());
    const content = {
      ...TEST_CONTENT,
      zombies: { ...TEST_CONTENT.zombies, spawn: { count: 5, minDistanceTiles: 0, gritones: 0 } },
    };
    const ctx = createCtx(result.world, content);
    expect(result.world.zombies.agents.capacity).toBe(content.zombies.capacity);
    tick(result.world, ctx);
    expect(result.world.zombies.agents.count).toBe(5);
  });
});
