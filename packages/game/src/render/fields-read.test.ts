import { createFieldView } from '@barbecho/sim';
import { describe, expect, it } from 'vitest';
import { FIELD_MODE, fieldMax, fieldPlane, nextFieldMode, paintField } from './fields-read';

describe('fields-read', () => {
  it('cicla apagado → olor → esporas → luz → apagado cuando se avanza', () => {
    let m = nextFieldMode(FIELD_MODE.off);
    expect(m).toBe(FIELD_MODE.smell);
    m = nextFieldMode(nextFieldMode(m));
    expect(m).toBe(FIELD_MODE.light);
    expect(nextFieldMode(m)).toBe(FIELD_MODE.off);
  });

  it('elige la rejilla del campo y ninguna cuando está apagado', () => {
    const v = createFieldView();
    expect(fieldPlane(v, FIELD_MODE.spores)).toBe(v.spores);
    expect(fieldPlane(v, FIELD_MODE.off)).toBeNull();
  });

  it('normaliza al máximo visible cuando pinta', () => {
    const plane = new Float32Array([0, 2, 4, 1]);
    const max = fieldMax(plane, 4);
    expect(max).toBe(4);
    const rgba = new Uint8ClampedArray(16);
    paintField(plane, 4, max, FIELD_MODE.smell, rgba);
    expect(rgba[3]).toBe(0);
    expect(rgba[11]).toBe(Math.round(0.7 * 255));
    expect(rgba[7]).toBe(Math.round(0.35 * 255));
  });

  it('deja todo transparente cuando el campo está vacío', () => {
    const rgba = new Uint8ClampedArray(8).fill(9);
    paintField(new Float32Array(2), 2, 0, FIELD_MODE.light, rgba);
    expect([rgba[3], rgba[7]]).toEqual([0, 0]);
  });
});
