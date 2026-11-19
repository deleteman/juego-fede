import { CONTENT } from '@barbecho/content';
import { describe, expect, it } from 'vitest';
import { TILE } from '../app';
import { maxPieces, siteCasters, sitePieces } from './house-layout';

const K = CONTENT.siteOrder.indexOf('house');
const HOUSE = CONTENT.sites['house'];
if (HOUSE === undefined || K < 0) throw new Error('falta el solar house en content');
const BUILT = HOUSE.stages.length;
const [, OY] = HOUSE.origin;

describe('house-layout', () => {
  it('monta una lista de piezas por etapa, de la ruina a la casa en pie', () => {
    for (let st = 0; st <= BUILT; st++) expect(sitePieces(K, st).length, `etapa ${st}`).toBeGreaterThan(0);
    expect(maxPieces(K)).toBe(Math.max(...[0, 1, 2, 3].map((st) => sitePieces(K, st).length)));
  });

  it('pone el tejado por encima de la huella solo cuando la casa está en pie', () => {
    const roofAbove = (st: number): boolean => sitePieces(K, st).some((p) => p.layer === 'roof' && p.y < OY * TILE);
    expect(roofAbove(BUILT)).toBe(true);
    for (let st = 0; st < BUILT; st++) expect(roofAbove(st), `etapa ${st}`).toBe(false);
  });

  it('proyecta sombra de muros y tejado desde la fila de delante, y nunca del suelo', () => {
    // La fila de delante de los muros, no la de la huella: el zócalo (escalón) es suelo y no se alza.
    const base = Math.max(...HOUSE.walls.map((w) => w[1]));
    const walls = siteCasters(K, BUILT);
    expect(walls.length).toBe(sitePieces(K, BUILT).filter((p) => p.layer !== 'floor').length);
    for (const c of walls) {
      expect(c.y).toBe(base);
      expect(c.row ?? 0).toBeGreaterThanOrEqual(0);
    }
    expect(siteCasters(K, 1)).toEqual([]);
  });

  it('se queda en la última etapa cuando el snapshot trae una mayor', () => {
    expect(sitePieces(K, BUILT + 3)).toEqual(sitePieces(K, BUILT));
  });

  it('cada hoja de los packs de render existe en public/assets', () => {
    const files = Object.keys(import.meta.glob('../../public/assets/**/*.png'));
    for (const pack of Object.values(CONTENT.render.packs))
      expect(files, pack.path).toContain(`../../public/assets/${pack.path}`);
  });
});
