import { describe, expect, it } from 'vitest';
import { stateStyle, UI_STATES, type Surface } from './state';

const SURFACES: Surface[] = ['dark', 'paper'];

describe('stateStyle', () => {
  it('distingue los cinco estados en cada superficie', () => {
    for (const s of SURFACES) {
      const keys = UI_STATES.map((st) => {
        const v = stateStyle(s, st);
        return `${v.rim}|${v.text}|${v.alpha}|${v.dy}`;
      });
      expect(new Set(keys).size).toBe(UI_STATES.length);
    }
  });

  it('el texto se lee distinto sobre oscuro y sobre papel', () => {
    for (const st of UI_STATES) expect(stateStyle('dark', st).text).not.toBe(stateStyle('paper', st).text);
  });

  it('devuelve siempre el mismo objeto (sin crear nada por frame)', () => {
    expect(stateStyle('dark', 'chosen')).toBe(stateStyle('dark', 'chosen'));
  });

  it('solo pulsado desplaza el contenido, y solo apagado baja la opacidad', () => {
    for (const st of UI_STATES) {
      expect(stateStyle('dark', st).dy).toBe(st === 'pressed' ? 1 : 0);
      expect(stateStyle('dark', st).alpha < 1).toBe(st === 'off');
    }
  });
});
