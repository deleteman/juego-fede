import { describe, expect, it } from 'vitest';
import { createSway, kickSway, leanTarget, resetSway, stepSway, swayAtRest, swayPos } from './sway';

const DT = 1 / 60;

describe('sway', () => {
  it('se inclina hacia el lado al que camina el jugador, en proporción a su velocidad', () => {
    expect(leanTarget(0.2, 0, 0.2, 1)).toBe(1);
    expect(leanTarget(-0.2, 0, 0.2, 1)).toBe(-1);
    expect(leanTarget(0.1, 0, 0.2, 1)).toBeCloseTo(0.5);
    // Más rápido que la velocidad de content (esquive): se queda en 1.
    expect(leanTarget(0.6, 0, 0.2, -1)).toBe(1);
  });

  it('en vertical se inclina hacia el lado fijo de la casilla, a media fuerza; quieto, nada', () => {
    expect(leanTarget(0, 0.2, 0.2, 1)).toBe(0.5);
    expect(leanTarget(0.01, -0.2, 0.2, -1)).toBe(-0.5);
    expect(leanTarget(0, 0, 0.2, 1)).toBe(0);
  });

  it('el empujón la inclina ya en el primer frame', () => {
    const s = createSway(1);
    kickSway(s, 0, -1);
    stepSway(s, 0, -1, DT);
    expect(swayPos(s, 0)).toBeLessThan(-0.05);
  });

  it('al soltarla rebota al otro lado y vuelve a su sitio', () => {
    const s = createSway(2);
    for (let i = 0; i < 60; i++) stepSway(s, 1, 1, DT);
    expect(swayPos(s, 1)).toBeCloseTo(1, 1);
    let min = 0;
    let t = 0;
    while (!swayAtRest(s, 1) && t < 5) {
      stepSway(s, 1, 0, DT);
      min = Math.min(min, swayPos(s, 1));
      t += DT;
    }
    expect(min).toBeLessThan(-0.2);
    expect(t).toBeLessThan(2);
    // El otro hueco no se ha movido.
    expect(swayAtRest(s, 0)).toBe(true);
  });

  it('un frame largo da la misma curva que muchos cortos y no explota', () => {
    const a = createSway(1);
    const b = createSway(1);
    stepSway(a, 0, 1, 0.5);
    for (let i = 0; i < 30; i++) stepSway(b, 0, 1, DT);
    expect(swayPos(a, 0)).toBeCloseTo(swayPos(b, 0), 4);
    resetSway(a, 0);
    expect(swayAtRest(a, 0)).toBe(true);
  });
});
