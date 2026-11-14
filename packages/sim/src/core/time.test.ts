import { describe, expect, it } from 'vitest';
import { createGameTime, gameTime } from './time';

describe('time', () => {
  it('empieza en el día 0 a medianoche cuando el tick es 0', () => {
    expect(gameTime(0, 100, createGameTime())).toEqual({ day: 0, dayFraction: 0 });
  });

  it('cambia de día cuando el tick cruza ticksPerDay', () => {
    expect(gameTime(250, 100, createGameTime())).toEqual({ day: 2, dayFraction: 0.5 });
  });

  it('avanza suave cuando el tick es fraccionario', () => {
    expect(gameTime(99.5, 100, createGameTime()).dayFraction).toBeCloseTo(0.995);
  });
});
