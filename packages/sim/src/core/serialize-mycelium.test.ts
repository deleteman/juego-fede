import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { createCtx } from '../tick';
import { createMycelium, emptyMycelium } from '../world/mycelium';
import { myceliumBytes, readMycelium, writeMycelium } from './serialize-mycelium';
import { deserialize, serialize } from './serialize';

const n = TEST_CONTENT.terrain.width * TEST_CONTENT.terrain.height;

describe('serialize-mycelium', () => {
  it('conserva esporulación y nodos cuando se escribe y se lee', () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.integer({ min: 0, max: n - 1 }), fc.float({ min: 0, max: 100, noNaN: true })), {
          maxLength: 40,
        }),
        fc.array(fc.tuple(fc.integer({ min: 0, max: n - 1 }), fc.integer({ min: 0, max: 1e6 })), {
          maxLength: TEST_CONTENT.mycelium.node.max,
        }),
        (spores, nodes) => {
          const m = createMycelium(TEST_CONTENT);
          m.lastSprout = spores.length * 7;
          for (const [i, s] of spores) m.spore[i] = s;
          for (const [t, e] of nodes) {
            m.nodeTile[m.nodeCount] = t;
            m.nodeEvent[m.nodeCount] = e;
            m.nodeCount++;
          }
          const view = new DataView(new ArrayBuffer(myceliumBytes(m)));
          expect(writeMycelium(view, 0, m)).toBe(view.byteLength);
          const read = readMycelium(view, 0);
          expect(read.next).toBe(view.byteLength);
          expect(read.mycelium).toEqual(m);
        },
      ),
      { numRuns: 40 },
    );
  });

  it('rechaza un bloque con más nodos que su capacidad', () => {
    const m = emptyMycelium(2, 2, 1);
    const view = new DataView(new ArrayBuffer(myceliumBytes(m)));
    writeMycelium(view, 0, m);
    view.setUint16(10 + 4 * 4, 2, true);
    expect(() => readMycelium(view, 0)).toThrow(RangeError);
  });

  it('migra un guardado v10 sin micelio y lo crea desde el terreno al ligarlo a content', () => {
    const world = worldWith();
    const full = serialize(world);
    const bytes = myceliumBytes(world.mycelium);
    // Tras el bloque mycelium solo quedan las secuencias de rng (vacías: u16) y los comandos (u32).
    const at = full.byteLength - 2 - 4 - bytes;
    const src = new Uint8Array(full);
    const out = new Uint8Array(full.byteLength - bytes);
    out.set(src.subarray(0, at));
    out.set(src.subarray(at + bytes), at);
    new DataView(out.buffer).setUint16(4, 10, true);
    const result = deserialize(out.buffer);
    if (!result.ok) throw new Error(result.reason);
    expect(result.world.mycelium.width).toBe(0);
    createCtx(result.world, TEST_CONTENT);
    expect(result.world.mycelium).toEqual(createMycelium(TEST_CONTENT));
  });
});
