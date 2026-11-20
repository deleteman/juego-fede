import { CONTENT } from '@barbecho/content';
import { describe, expect, it } from 'vitest';
import { TILE } from '../app';
import { maxPieces, siteCasters, sitePieces, siteSortBases } from './house-layout';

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

  it('ordena cada objeto por donde toca el suelo: la fachada en la fila de delante, la cama entera en la de abajo', () => {
    const front = HOUSE.origin[1] + Math.max(...HOUSE.walls.map((w) => w[1]));
    // Con todo opaco hasta abajo, la base es el borde de abajo de la fila desde la que se alza.
    for (let st = 0; st <= BUILT; st++) {
      const pieces = sitePieces(K, st);
      const bases = siteSortBases(K, st, () => TILE - 1);
      pieces.forEach((p, j) => {
        const row = (p.y - TILE / 2) / TILE;
        const b = bases[j] ?? Number.NaN;
        if (p.flat || p.layer === 'floor' || p.layer === 'roof') return expect(b, `etapa ${st} pieza ${j}`).toBeNaN();
        expect(b, `etapa ${st} pieza ${j}`).toBeGreaterThanOrEqual((row + 1) * TILE);
        if (p.layer === 'shell' && row <= front) expect(b, `etapa ${st} fachada ${j}`).toBe((front + 1) * TILE);
      });
    }
    // Con el dibujo acabando en la fila 10 del tile, la cama (2×2 en dx 2, dy 4–5) se ordena entera por la fila 10
    // de su fila de abajo; el barril de debajo (dy 6–7) es otro objeto, con su propia base.
    const pieces = sitePieces(K, BUILT);
    const bases = siteSortBases(K, BUILT, () => 10);
    const at = (dx: number, dy: number): number =>
      pieces.findIndex(
        (p) =>
          p.layer === 'inner' &&
          p.x === (HOUSE.origin[0] + dx) * TILE + TILE / 2 &&
          p.y === (HOUSE.origin[1] + dy) * TILE + TILE / 2,
      );
    const bed = (HOUSE.origin[1] + 5) * TILE + 11;
    expect(bases[at(2, 4)]).toBe(bed);
    expect(bases[at(3, 5)]).toBe(bed);
    expect(bases[at(2, 6)]).toBe((HOUSE.origin[1] + 7) * TILE + 11);
  });

  it('pone la puerta a la altura de la fachada y deja fuera del orden el suelo del interior', () => {
    const pieces = sitePieces(K, BUILT);
    const bases = siteSortBases(K, BUILT, (f) => f % 16);
    const shellAt = (dx: number, dy: number): number =>
      pieces.findIndex(
        (p) =>
          p.layer === 'shell' &&
          p.x === (HOUSE.origin[0] + dx) * TILE + TILE / 2 &&
          p.y === (HOUSE.origin[1] + dy) * TILE + TILE / 2,
      );
    // La puerta (otro pack, medio tile corrida) se solapa con la fachada: mismo objeto, misma base, y va después.
    const door = shellAt(5.5, 8);
    const wall = shellAt(5, 8);
    expect(door).toBeGreaterThan(wall);
    expect(bases[door]).toBe(bases[wall]);
    // El suelo que rellena donde estaban los muros no se ordena por Y.
    const flat = pieces.flatMap((p, j) => (p.flat ? [j] : []));
    expect(flat.length).toBeGreaterThan(0);
    for (const j of flat) expect(bases[j]).toBeNaN();
  });
});
