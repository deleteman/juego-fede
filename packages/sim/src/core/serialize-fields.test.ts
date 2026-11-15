import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { TEST_CONTENT } from '../../tests/builders';
import { addLight, createFields, depositSmell, depositSpores, emitSound } from '../world/fields';
import { fieldsBytes, readFields, writeFields } from './serialize-fields';

const coord = fc.double({ min: 0, max: 64, noNaN: true });
const level = fc.double({ min: 0.1, max: 10, noNaN: true });

describe('serialize-fields', () => {
  it('conserva olor, esporas, sonidos y luces cuando se escribe y se lee', () => {
    const sound = TEST_CONTENT.fields.sound;
    fc.assert(
      fc.property(
        fc.array(fc.tuple(coord, coord, level), { maxLength: 30 }),
        fc.array(fc.tuple(coord, coord, level, fc.integer({ min: 0, max: 1000 })), { maxLength: 80 }),
        fc.array(fc.tuple(coord, coord, level, level), { maxLength: 80 }),
        (deposits, sounds, lights) => {
          const f = createFields(TEST_CONTENT);
          for (const [x, y, a] of deposits) {
            depositSmell(f, x, y, a);
            depositSpores(f, y, x, a);
          }
          for (const [x, y, l, cause] of sounds) emitSound(f, sound, x, y, l, cause);
          for (const [x, y, l, r] of lights) addLight(f, x, y, l, r, 9);
          const view = new DataView(new ArrayBuffer(fieldsBytes(f)));
          expect(writeFields(view, 0, f)).toBe(view.byteLength);
          const read = readFields(view, 0);
          expect(read.next).toBe(view.byteLength);
          expect(read.fields).toEqual(f);
        },
      ),
      { numRuns: 40 },
    );
  });

  it('rechaza un bloque con más sonidos que su capacidad', () => {
    const f = createFields(TEST_CONTENT);
    const view = new DataView(new ArrayBuffer(fieldsBytes(f)));
    writeFields(view, 0, f);
    view.setUint16(5, 0, true); // capacidad de pulsos = 0
    view.setUint16(9 + 2 * f.smell.length * 4, 1, true); // y un sonido
    expect(() => readFields(view, 0)).toThrow(RangeError);
  });
});
