import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { projectilesBytes } from './serialize-projectiles';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { createCtx, tick } from '../tick';
import { removeAgent, spawnAgent } from '../world/agents';
import { createZombies, emptyZombies, type Zombies } from '../world/zombies';
import { fireBytes } from './serialize-fire';
import { myceliumBytes } from './serialize-mycelium';
import { waterBytes } from './serialize-water';
import { readZombies, writeZombies, zombiesBytes } from './serialize-zombies';
import { BODY_BYTES, COMBAT_BYTES, deserialize, SCHEMA_VERSION, serialize } from './serialize';
import { sitesBytes } from './serialize-sites';
import { trapsBytes } from './serialize-traps';
import { corpsesBytes } from './serialize-corpses';
import { treesBytes } from './serialize-trees';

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

/** Fila del bloque actual (v20), en bytes. */
const ROW = 58;

/**
 * Bloque antiguo de `z`: el actual con cada fila recortada a sus primeros `keep` bytes y, si `head` es 13,
 * sin lastHorde en la cabecera (v9).
 */
function asOldBlock(z: Zombies, keep: number, head: 13 | 17): DataView {
  const cur = new Uint8Array(zombiesBytes(z));
  writeZombies(new DataView(cur.buffer), 0, z);
  const out = new Uint8Array(cur.byteLength - (17 - head) - z.agents.count * (ROW - keep));
  out.set(cur.subarray(0, head));
  let src = 17;
  let dst = head;
  for (let i = 0; i < z.agents.count; i++, src += ROW, dst += keep) out.set(cur.subarray(src, src + keep), dst);
  out.set(cur.subarray(src), dst);
  return new DataView(out.buffer);
}

/** v9: sin lastHorde ni memC/timer/hold/calm al final de cada fila. */
const asV9Block = (z: Zombies): DataView => asOldBlock(z, 34, 13);
/** v13: sin hold ni calm. */
const asV13Block = (z: Zombies): DataView => asOldBlock(z, 42, 17);
/** v15: sin calm. */
const asV15Block = (z: Zombies): DataView => asOldBlock(z, 46, 17);
/** v19: sin burn ni burnC. */
const asV19Block = (z: Zombies): DataView => asOldBlock(z, 50, 17);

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
            z.agents.burn[i] = i * 13;
            z.agents.burnC[i] = i * 5;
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

  it('migra un bloque v15 sin calma: ninguno ignora al jugador', () => {
    const z = createZombies(TEST_CONTENT);
    spawnAgent(z.agents, 0, 3, 4);
    spawnAgent(z.agents, 1, 5, 6);
    z.agents.hold[0] = 40;
    z.agents.calm[1] = 99;
    const view = asV15Block(z);
    const read = readZombies(view, 0, 15);
    expect(read.next).toBe(view.byteLength);
    z.agents.calm[1] = 0;
    expect(read.zombies).toEqual(z);
  });

  it('migra un bloque v19 sin fuego: ninguno arde', () => {
    const z = createZombies(TEST_CONTENT);
    spawnAgent(z.agents, 0, 3, 4);
    spawnAgent(z.agents, 1, 5, 6);
    z.agents.calm[1] = 99;
    z.agents.burn[0] = 70;
    z.agents.burnC[0] = 3;
    const view = asV19Block(z);
    const read = readZombies(view, 0, 19);
    expect(read.next).toBe(view.byteLength);
    z.agents.burn[0] = 0;
    z.agents.burnC[0] = 0;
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
      COMBAT_BYTES +
      BODY_BYTES +
      projectilesBytes(world.projectiles) +
      treesBytes(world.trees) +
      sitesBytes(world.sites) +
      trapsBytes(world.traps) +
      corpsesBytes(world.corpses);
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
