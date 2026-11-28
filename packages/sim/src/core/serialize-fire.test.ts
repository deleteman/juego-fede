import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { projectilesBytes } from './serialize-projectiles';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { createCtx } from '../tick';
import { createFire, emptyFire } from '../world/fire';
import { createMycelium } from '../world/mycelium';
import { BODY_BYTES, COMBAT_BYTES, deserialize, serialize } from './serialize';
import { fireBytes, readFire, writeFire } from './serialize-fire';
import { myceliumBytes } from './serialize-mycelium';
import { waterBytes } from './serialize-water';
import { sitesBytes } from './serialize-sites';
import { trapsBytes } from './serialize-traps';
import { corpsesBytes } from './serialize-corpses';
import { treesBytes } from './serialize-trees';

const n = TEST_CONTENT.terrain.width * TEST_CONTENT.terrain.height;

describe('serialize-fire', () => {
  it('conserva casillas ardiendo, ceniza e incendio en curso cuando se escribe y se lee', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 0, max: n - 1 }), { maxLength: 40 }),
        fc.array(fc.tuple(fc.integer({ min: 0, max: n - 1 }), fc.integer({ min: 1, max: 0xffff })), {
          maxLength: 20,
        }),
        fc.integer({ min: 0, max: 1e6 }),
        (burning, ashes, episode) => {
          const f = createFire(TEST_CONTENT);
          for (const [i, a] of ashes) {
            if (f.ash[i] === 0) f.ashCount++;
            f.ash[i] = a;
          }
          for (const i of burning) {
            f.left[i] = 1 + (i % 9);
            f.kind[i] = i % 4;
            f.cause[i] = episode + i;
            f.burning[f.count++] = i;
          }
          f.episode = episode;
          f.burned = burning.length;
          f.steps = ashes.length;
          const view = new DataView(new ArrayBuffer(fireBytes(f)));
          expect(writeFire(view, 0, f)).toBe(view.byteLength);
          const read = readFire(view, 0);
          expect(read.next).toBe(view.byteLength);
          expect(read.fire).toEqual(f);
        },
      ),
      { numRuns: 40 },
    );
  });

  it('rechaza un bloque con más casillas ardiendo que su capacidad', () => {
    const f = emptyFire(2, 2, 1);
    const view = new DataView(new ArrayBuffer(fireBytes(f)));
    writeFire(view, 0, f);
    view.setUint16(18 + 4 * 9, 2, true);
    expect(() => readFire(view, 0)).toThrow(RangeError);
  });

  it('migra un guardado v11 sin fuego ni cal: lo crea vacío al ligarlo a content', () => {
    const world = worldWith();
    const full = serialize(world);
    const cells = world.mycelium.width * world.mycelium.height;
    // v11 tampoco tenía los bloques water y combat, que van detrás
    const fire =
      fireBytes(world.fire) +
      waterBytes(world.farm) +
      COMBAT_BYTES +
      BODY_BYTES +
      projectilesBytes(world.projectiles) +
      treesBytes(world.trees) +
      sitesBytes(world.sites) +
      trapsBytes(world.traps) +
      corpsesBytes(world.corpses);
    const lime = cells * 2; // la cal va al final del bloque mycelium, justo antes del bloque fire
    const at = full.byteLength - 2 - 4 - fire - lime;
    const src = new Uint8Array(full);
    const out = new Uint8Array(full.byteLength - fire - lime);
    out.set(src.subarray(0, at));
    out.set(src.subarray(at + lime + fire), at);
    new DataView(out.buffer).setUint16(4, 11, true);
    const result = deserialize(out.buffer);
    if (!result.ok) throw new Error(result.reason);
    expect(result.world.fire.width).toBe(0);
    expect(myceliumBytes(result.world.mycelium)).toBe(myceliumBytes(world.mycelium));
    createCtx(result.world, TEST_CONTENT);
    expect(result.world.fire).toEqual(createFire(TEST_CONTENT));
    expect(result.world.mycelium).toEqual(createMycelium(TEST_CONTENT));
  });
});
