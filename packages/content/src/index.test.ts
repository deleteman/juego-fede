import { describe, expect, it } from 'vitest';
import { CONTENT, CONTENT_VERSION } from './index';

describe('@barbecho/content', () => {
  it('expone su API pública cuando se importa', () => {
    expect(CONTENT_VERSION).toBe(1);
  });

  it('está congelado en profundidad cuando se importa', () => {
    expect(Object.isFrozen(CONTENT)).toBe(true);
    expect(Object.isFrozen(CONTENT.config)).toBe(true);
    expect(Object.isFrozen(CONTENT.crops['wheat']?.seasons)).toBe(true);
  });

  it('trae los datos compilados de data/ cuando se importa', () => {
    expect(CONTENT.crops['sunflower']?.fuel).toBe(true);
    expect(CONTENT.text['es']?.['crop.wheat.name']).toBe('trigo');
  });
});
