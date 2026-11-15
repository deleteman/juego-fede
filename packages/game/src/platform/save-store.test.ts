import { describe, expect, it } from 'vitest';
import { createFsSaveStore, createMemoryFs, fromBase64, SAVE_PATHS, toBase64, type FsPort } from './save-store';

const buf = (...bytes: number[]): ArrayBuffer => Uint8Array.from(bytes).buffer;
const bytes = (b: ArrayBuffer | null): number[] => (b === null ? [] : [...new Uint8Array(b)]);

describe('save-store', () => {
  it('lee null cuando no hay nada guardado', async () => {
    const store = createFsSaveStore(createMemoryFs());
    expect(await store.read()).toEqual({ current: null, backup: null });
  });

  it('pasa el actual a copia del día anterior cuando el guardado rota', async () => {
    const store = createFsSaveStore(createMemoryFs());
    await store.write(buf(1), true);
    await store.write(buf(2), false);
    await store.write(buf(3), true);
    const files = await store.read();
    expect([bytes(files.current), bytes(files.backup)]).toEqual([[3], [2]]);
  });

  it('no toca la copia cuando el guardado es de segundo plano', async () => {
    const store = createFsSaveStore(createMemoryFs());
    await store.write(buf(1), true);
    await store.write(buf(2), true);
    await store.write(buf(9), false);
    expect(bytes((await store.read()).backup)).toEqual([1]);
  });

  it('recupera el temporal cuando la app murió entre quitar el actual y renombrar', async () => {
    const fs = createMemoryFs();
    const store = createFsSaveStore(fs);
    await store.write(buf(1), true);
    // Muere justo tras mover el actual a copia: queda el temporal completo y no hay actual.
    const dying: FsPort = {
      ...fs,
      rename: (from, to) => (from === SAVE_PATHS.temp ? Promise.reject(new Error('muerta')) : fs.rename(from, to)),
    };
    await createFsSaveStore(dying)
      .write(buf(2), true)
      .catch(() => {});
    expect(fs.files.has(SAVE_PATHS.current)).toBe(false);
    const files = await createFsSaveStore(fs).read();
    expect([bytes(files.current), bytes(files.backup)]).toEqual([[2], [1]]);
  });

  it('escribe en orden cuando llegan dos guardados seguidos', async () => {
    const store = createFsSaveStore(createMemoryFs());
    await Promise.all([store.write(buf(1), false), store.write(buf(2), false)]);
    expect(bytes((await store.read()).current)).toEqual([2]);
  });

  it('hace la ida y vuelta a base64 de un binario grande', () => {
    const big = new Uint8Array(100_000).map((_, i) => (i * 31) & 0xff);
    expect(bytes(fromBase64(toBase64(big.buffer)))).toEqual([...big]);
  });
});
