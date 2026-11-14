import { describe, expect, it } from 'vitest';
import { TOOLS_READY } from './index';

describe('@barbecho/tools', () => {
  it('expone su API pública cuando se importa', () => {
    expect(TOOLS_READY).toBe(false);
  });
});
