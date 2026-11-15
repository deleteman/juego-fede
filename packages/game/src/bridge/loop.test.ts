import { describe, expect, it } from 'vitest';
import { createFixedStep } from './loop';

describe('loop', () => {
  it('no avanza cuando aún no ha pasado un tick completo', () => {
    let ticks = 0;
    const advance = createFixedStep(() => ticks++, 100);
    advance(0);
    advance(99);
    expect(ticks).toBe(0);
  });

  it('acumula el resto cuando el reloj llega irregular', () => {
    let ticks = 0;
    const advance = createFixedStep(() => ticks++, 100);
    for (const now of [0, 60, 130, 210, 300]) advance(now);
    expect(ticks).toBe(3);
  });

  it('limita la recuperación cuando hubo una pausa larga', () => {
    let ticks = 0;
    const advance = createFixedStep(() => ticks++, 100);
    advance(0);
    expect(advance(10_000)).toBe(5);
    expect(advance(10_050)).toBe(0);
  });

  it('da tantos ticks por llamada como permita maxCatchUp cuando el reloj va acelerado', () => {
    // 200×: tick de 0,5 ms; el intervalo del worker llama cada 25 ms → 50 ticks.
    const advance = createFixedStep(() => {}, 0.5, 1000);
    advance(0);
    expect(advance(25)).toBe(50);
  });
});
