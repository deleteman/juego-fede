import { describe, expect, it } from 'vitest';
import { phase } from './attack-cue';

describe('attack-cue', () => {
  it('el avance va de 0 a 1 y se queda en 1 cuando el efecto termina', () => {
    expect(phase(0, 300)).toBe(0);
    expect(phase(150, 300)).toBeCloseTo(0.5);
    expect(phase(900, 300)).toBe(1);
  });
});
