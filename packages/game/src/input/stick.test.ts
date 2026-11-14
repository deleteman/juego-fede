import { describe, expect, it } from 'vitest';
import { intentChanged, keysVector, STICK_DEAD_ZONE, STICK_RADIUS, stickVector, type Vec } from './stick';

const v = (): Vec => ({ x: 0, y: 0 });

describe('stick', () => {
  it('da cero cuando el dedo está dentro de la zona muerta', () => {
    expect(stickVector(0, 0, STICK_RADIUS * STICK_DEAD_ZONE * 0.9, 0, v())).toEqual({ x: 0, y: 0 });
  });

  it('satura en longitud 1 cuando el dedo sale del radio', () => {
    const out = stickVector(0, 0, STICK_RADIUS * 3, STICK_RADIUS * 3, v());
    expect(Math.hypot(out.x, out.y)).toBeCloseTo(1);
    expect(out.x).toBeCloseTo(out.y);
  });

  it('crece desde cero sin salto cuando el dedo apenas sale de la zona muerta', () => {
    const out = stickVector(0, 0, STICK_RADIUS * (STICK_DEAD_ZONE + 0.01), 0, v());
    expect(out.x).toBeGreaterThan(0);
    expect(out.x).toBeLessThan(0.05);
  });

  it('normaliza la diagonal cuando se pulsan dos teclas', () => {
    const out = keysVector(false, true, false, true, v());
    expect(Math.hypot(out.x, out.y)).toBeCloseTo(1);
  });

  it('se anula cuando se pulsan teclas opuestas', () => {
    expect(keysVector(true, true, false, false, v())).toEqual({ x: 0, y: 0 });
  });

  it('pide comando cuando se arranca o se para, y no cuando la variación es mínima', () => {
    expect(intentChanged({ x: 0, y: 0 }, { x: 0.01, y: 0 })).toBe(true);
    expect(intentChanged({ x: 0.5, y: 0 }, { x: 0, y: 0 })).toBe(true);
    expect(intentChanged({ x: 0.5, y: 0 }, { x: 0.52, y: 0 })).toBe(false);
    expect(intentChanged({ x: 0.5, y: 0 }, { x: 0.6, y: 0 })).toBe(true);
  });
});
