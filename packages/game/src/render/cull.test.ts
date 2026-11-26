import { describe, expect, it } from 'vitest';
import { CULL_CHUNK_TILES, CULL_MARGIN_TILES, inView, tileInChunks, viewChunks } from './cull';

const TILE = 16;
const view = { x: 160, y: 160, right: 640, bottom: 430 };

describe('cull', () => {
  it('deja dentro lo que cae en el margen y fuera lo que lo pasa', () => {
    expect(inView(view, 400, 300, 32)).toBe(true);
    expect(inView(view, 160 - 32, 300, 32)).toBe(true);
    expect(inView(view, 160 - 33, 300, 32)).toBe(false);
    expect(inView(view, 400, 430 + 33, 32)).toBe(false);
  });

  it('cubre la vista con su margen en trozos y solo avisa cuando cambian', () => {
    const out = new Int32Array([-1, -1, -1, -1]);
    expect(viewChunks(view, TILE, out)).toBe(true);
    const span = CULL_CHUNK_TILES * TILE;
    const m = CULL_MARGIN_TILES * TILE;
    expect([...out]).toEqual([
      Math.floor((160 - m) / span),
      Math.floor((160 - m) / span),
      Math.floor((640 + m) / span),
      Math.floor((430 + m) / span),
    ]);
    expect(viewChunks({ ...view, x: 161, right: 641 }, TILE, out)).toBe(false);
    expect(viewChunks({ ...view, x: 160 + 128, right: 640 + 128 }, TILE, out)).toBe(true);
  });

  it('sitúa cada tile en su trozo cuando se pregunta por el rango', () => {
    const range = new Int32Array([1, 1, 2, 2]);
    expect(tileInChunks(range, 8, 8)).toBe(true);
    expect(tileInChunks(range, 23, 23)).toBe(true);
    expect(tileInChunks(range, 7, 10)).toBe(false);
    expect(tileInChunks(range, 24, 10)).toBe(false);
  });
});
