import { CONTENT } from '@barbecho/content';
import { describe, expect, it } from 'vitest';
import { TILE } from '../app';
import { maxPieces, siteCasters, sitePieces, siteRiseRows } from './house-layout';

const K = CONTENT.siteOrder.indexOf('house');
const HOUSE = CONTENT.sites['house'];
if (HOUSE === undefined || K < 0) throw new Error('falta el solar house en content');
const BUILT = HOUSE.stages.length;

describe('house-layout', () => {
  it('monta una lista de piezas por etapa, de la ruina a la casa en pie', () => {
    for (let st = 0; st <= BUILT; st++) expect(sitePieces(K, st).length, `etapa ${st}`).toBeGreaterThan(0);
    expect(maxPieces(K)).toBe(Math.max(...[0, 1, 2, 3].map((st) => sitePieces(K, st).length)));
  });

  it('pone el tejado en la casa en pie, y fachada e interior desde que hay paredes', () => {
    const has = (st: number, layer: string): boolean => sitePieces(K, st).some((p) => p.layer === layer);
    expect(has(BUILT, 'roof')).toBe(true);
    // Sin terminar no hay tejado: lo que tapa al que pasa detrás lo decide el orden por Y.
    for (let st = 0; st < BUILT; st++) expect(has(st, 'roof'), `etapa ${st}`).toBe(false);
    // Desde que se terminan las paredes: fachada desde fuera e interior desde dentro.
    const wallsAt = HOUSE.stages.findIndex((s) => s.id === HOUSE.wallsAfter) + 1;
    for (let st = 0; st <= BUILT; st++) expect(has(st, 'shell'), `etapa ${st}`).toBe(st >= wallsAt);
    for (let st = 0; st <= BUILT; st++) expect(has(st, 'inner'), `etapa ${st}`).toBe(st >= wallsAt);
  });

  it('repite las piezas con w×h en su rectángulo', () => {
    const raw = CONTENT.render.sites['house']?.[BUILT] ?? [];
    expect(sitePieces(K, BUILT).length).toBe(raw.reduce((n, p) => n + p.w * p.h, 0));
  });

  it('proyecta sombra de muros y tejado desde la fila de delante, y nunca del suelo ni del interior', () => {
    // La fila de delante de los muros, no la de la huella: el zócalo (escalón) es suelo y no se alza.
    const base = Math.max(...HOUSE.walls.map((w) => w[1]));
    const walls = siteCasters(K, BUILT);
    const lifted = sitePieces(K, BUILT).filter((p) => p.layer !== 'floor' && p.layer !== 'inner');
    expect(walls.length).toBe(lifted.length);
    for (const c of walls) {
      expect(c.y).toBeGreaterThanOrEqual(base);
      expect(c.row ?? 0).toBeGreaterThanOrEqual(0);
    }
  });

  it('sin tejado, cada muro proyecta desde su base y no desde la fachada', () => {
    const wallsAt = HOUSE.stages.findIndex((s) => s.id === HOUSE.wallsAfter) + 1;
    const front = Math.max(...HOUSE.walls.map((w) => w[1]));
    const casters = siteCasters(K, wallsAt);
    expect(casters.length).toBeGreaterThan(0);
    expect(casters.some((c) => c.y < front)).toBe(true);
    for (const c of casters) expect(c.row ?? 0, `(${c.x},${c.y})`).toBeLessThanOrEqual(2);
    expect(Math.max(...casters.map((c) => c.y))).toBe(front);
  });

  it('se queda en la última etapa cuando el snapshot trae una mayor', () => {
    expect(sitePieces(K, BUILT + 3)).toEqual(sitePieces(K, BUILT));
  });

  it('cada hoja de los packs de render existe en public/assets', () => {
    const files = Object.keys(import.meta.glob('../../public/assets/**/*.png'));
    for (const pack of Object.values(CONTENT.render.packs))
      expect(files, pack.path).toContain(`../../public/assets/${pack.path}`);
  });
  it('alza la fachada desde la fila de delante y cada objeto de varias filas desde la de abajo', () => {
    const front = HOUSE.origin[1] + Math.max(...HOUSE.walls.map((w) => w[1]));
    for (let st = 0; st <= BUILT; st++) {
      const pieces = sitePieces(K, st);
      const rise = siteRiseRows(K, st);
      pieces.forEach((p, j) => {
        const row = (p.y - TILE / 2) / TILE;
        const r = rise[j] ?? Number.NaN;
        // Nada se alza desde más arriba de donde está.
        expect(r, `etapa ${st} pieza ${j}`).toBeGreaterThanOrEqual(row);
        if (p.layer === 'shell' && row <= front) expect(r, `etapa ${st} fachada ${j}`).toBe(front);
      });
    }
    // La cama (2×2 en dx 2, dy 4–5): sus dos filas se alzan desde la de abajo, para no partir al que pasa.
    const pieces = sitePieces(K, BUILT);
    const rise = siteRiseRows(K, BUILT);
    const at = (dx: number, dy: number): number =>
      pieces.findIndex(
        (p) =>
          p.layer === 'inner' &&
          p.x === (HOUSE.origin[0] + dx) * TILE + TILE / 2 &&
          p.y === (HOUSE.origin[1] + dy) * TILE + TILE / 2,
      );
    expect(rise[at(2, 4)]).toBe(HOUSE.origin[1] + 5);
    expect(rise[at(2, 5)]).toBe(HOUSE.origin[1] + 5);
  });
});
