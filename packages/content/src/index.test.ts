import { describe, expect, it } from 'vitest';
import { CONTENT, CONTENT_VERSION } from './index';

describe('@barbecho/content', () => {
  it('expone su API pública cuando se importa', () => {
    expect(CONTENT_VERSION).toBe(1);
  });

  it('está congelado cuando se importa', () => {
    expect(Object.isFrozen(CONTENT)).toBe(true);
  });
});
