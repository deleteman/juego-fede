import { HIT, TRAP_EVENTS, type SimEvent } from '@barbecho/sim';
import { describe, expect, it } from 'vitest';
import { createTrapQueue, decodeTrap, TFX, type TrapEntry } from './trap-queue';

const ev = (type: string, actors: number[]): SimEvent => ({ id: 1, tick: 0, type, actors, cause: null });
const out = (): TrapEntry => ({ fx: TFX.placed, kind: 0, tile: 0 });

describe('decodeTrap', () => {
  it('colocar, retirar, rearmar, sentir, disparar y vaciarse traen pieza y casilla', () => {
    const o = out();
    const cases: [string, number][] = [
      [TRAP_EVENTS.placed, TFX.placed],
      [TRAP_EVENTS.removed, TFX.removed],
      [TRAP_EVENTS.rearmed, TFX.rearmed],
      [TRAP_EVENTS.sensed, TFX.sensed],
      [TRAP_EVENTS.fired, TFX.fired],
      [TRAP_EVENTS.drained, TFX.drained],
    ];
    for (const [type, fx] of cases) {
      expect(decodeTrap(ev(type, [3, 120, 0]), o)).toBe(true);
      expect(o).toEqual({ fx, kind: 3, tile: 120 });
    }
  });

  it('el golpe de la trampa va a la casilla del zombie y distingue el remate', () => {
    const o = out();
    decodeTrap(ev(TRAP_EVENTS.hit, [2, 0, 77, HIT.downed]), o);
    expect(o).toEqual({ fx: TFX.hit, kind: 2, tile: 77 });
    decodeTrap(ev(TRAP_EVENTS.hit, [2, 0, 78, HIT.killed]), o);
    expect(o).toEqual({ fx: TFX.killed, kind: 2, tile: 78 });
  });

  it('cablear, el rechazo y lo que no es de trampas no dejan efecto en el sitio', () => {
    const o = out();
    expect(decodeTrap(ev(TRAP_EVENTS.wired, [0, 1, 0]), o)).toBe(false);
    expect(decodeTrap(ev(TRAP_EVENTS.rejected, [1]), o)).toBe(false);
    expect(decodeTrap(ev('whistle.blown', [0]), o)).toBe(false);
  });
});

describe('createTrapQueue', () => {
  it('sale en orden y, llena, descarta lo más viejo', () => {
    const q = createTrapQueue(2);
    q.push(ev(TRAP_EVENTS.placed, [0, 1]));
    q.push(ev(TRAP_EVENTS.sensed, [0, 2]));
    q.push(ev(TRAP_EVENTS.fired, [0, 3]));
    const o = out();
    expect(q.pop(o) && o.tile).toBe(2);
    expect(q.pop(o) && o.tile).toBe(3);
    expect(q.pop(o)).toBe(false);
  });
});
