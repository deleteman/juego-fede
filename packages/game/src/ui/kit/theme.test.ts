import { describe, expect, it } from 'vitest';
import { LAYER, SPACE, TEXT } from './theme';

describe('theme', () => {
  it('ordena las capas de abajo arriba: mundo-UI < HUD < paneles < modal < aviso < debug', () => {
    const order = ['worldUi', 'hud', 'panel', 'modal', 'toast', 'debug'] as const;
    for (let i = 1; i < order.length; i++) expect(LAYER[order[i]!]).toBeGreaterThan(LAYER[order[i - 1]!]);
  });

  it('da espaciados enteros y dos estilos de texto distintos', () => {
    for (const v of Object.values(SPACE)) expect(Number.isInteger(v)).toBe(true);
    expect(TEXT.body.font).not.toBe(TEXT.title.font);
  });
});
