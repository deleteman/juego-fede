import { describe, expect, it } from 'vitest';
import { missingGlyphs, textWidth } from './font';
import { UI_FONT } from './font-metrics';

const ASSETS = import.meta.glob('../../../public/assets/ui-font/*', { query: '?url', import: 'default' });

describe('font', () => {
  it('trae las hojas y los XML de las dos variantes', () => {
    const names = Object.keys(ASSETS).map((p) => p.split('/').pop());
    for (const f of ['ui-font.png', 'ui-font.xml', 'ui-font-bold.png', 'ui-font-bold.xml']) expect(names).toContain(f);
  });

  it('cubre el castellano: acentos, ñ, ü, ¿¡, «» y …', () => {
    expect(missingGlyphs('¿Ñandú? ¡Pingüino! «Árbol, cañón, éxito, índice, Úrsula, ÓÉÍÜ»… 0123456789 %/+-=()')).toEqual(
      [],
    );
  });

  it('mide en enteros, sin el hueco final, y la negrita suma un píxel por glifo', () => {
    expect(textWidth('')).toBe(0);
    expect(textWidth('a')).toBe((UI_FONT.advance['a'] ?? 0) - UI_FONT.spacing);
    expect(textWidth('aaa', true) - textWidth('aaa')).toBe(3);
    expect(Number.isInteger(textWidth('Placa de presión'))).toBe(true);
  });

  it('mide un carácter que falta como «?»', () => {
    expect(textWidth('€')).toBe(textWidth('?'));
    expect(missingGlyphs('a€b€')).toEqual(['€']);
  });
});
