import { describe, expect, it } from 'vitest';
import { SIM_VERSION } from './index';

describe('@barbecho/sim', () => {
  it('expone su API pública cuando se importa', () => {
    expect(SIM_VERSION).toBe(1);
  });
});
