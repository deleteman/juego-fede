import { describe, expect, it } from 'vitest';
import { TEST_CONTENT } from '../../tests/builders';
import {
  addLight,
  cellOf,
  createFields,
  depositSmell,
  emitSound,
  emptyFields,
  ensureFields,
  removeLight,
  removeSound,
} from './fields';

const sound = TEST_CONTENT.fields.sound;

describe('fields (estado)', () => {
  it('crea una celda por cada cellTiles×cellTiles tiles del mapa', () => {
    const f = createFields(TEST_CONTENT);
    const { width, height } = TEST_CONTENT.terrain;
    expect(f.cellsW).toBe(Math.ceil(width / TEST_CONTENT.fields.cellTiles));
    expect(f.cellsH).toBe(Math.ceil(height / TEST_CONTENT.fields.cellTiles));
    expect(f.smell.length).toBe(f.cellsW * f.cellsH);
  });

  it('recorta al borde la celda de un punto fuera del mapa', () => {
    const f = emptyFields(4, 4, 4, 1, 1);
    expect(cellOf(f, -3, -3)).toBe(0);
    expect(cellOf(f, 99, 99)).toBe(15);
    expect(cellOf(f, 5, 9)).toBe(2 * 4 + 1);
  });

  it('ignora depósitos no positivos o NaN', () => {
    const f = emptyFields(2, 2, 4, 1, 1);
    depositSmell(f, 1, 1, -1);
    depositSmell(f, 1, 1, Number.NaN);
    expect([...f.smell]).toEqual([0, 0, 0, 0]);
  });

  it('pisa al sonido más débil cuando la tabla está llena y el nuevo es más fuerte', () => {
    const f = emptyFields(2, 2, 4, 2, 1);
    emitSound(f, sound, 0, 0, 1, 10);
    emitSound(f, sound, 0, 0, 0.5, 11);
    expect(emitSound(f, sound, 0, 0, 0.3, 12)).toBe(false);
    expect(emitSound(f, sound, 0, 0, 2, 13)).toBe(true);
    expect([...f.soundCause]).toEqual([10, 13]);
  });

  it('no emite un sonido por debajo de lo audible', () => {
    const f = emptyFields(2, 2, 4, 2, 1);
    expect(emitSound(f, sound, 0, 0, sound.audible / 2, 1)).toBe(false);
    expect(f.soundCount).toBe(0);
  });

  it('deja el hueco a cero cuando quita un sonido', () => {
    const f = emptyFields(2, 2, 4, 2, 1);
    emitSound(f, sound, 1, 1, 1, 10);
    emitSound(f, sound, 2, 2, 1, 11);
    removeSound(f, 0);
    expect(f.soundCount).toBe(1);
    expect(f.soundCause[0]).toBe(11);
    expect(f.soundLevel[1]).toBe(0);
  });

  it('devuelve −1 cuando no caben más luces y mueve la última al quitar una', () => {
    const f = emptyFields(2, 2, 4, 1, 2);
    expect(addLight(f, 1, 1, 1, 4, 1)).toBe(0);
    expect(addLight(f, 2, 2, 1, 4, 2)).toBe(1);
    expect(addLight(f, 3, 3, 1, 4, 3)).toBe(-1);
    removeLight(f, 0);
    expect(f.lightCount).toBe(1);
    expect(f.lightCause[0]).toBe(2);
  });

  it('crea los campos de content cuando un guardado antiguo llega con 0×0', () => {
    const f = emptyFields(0, 0, 0, 0, 0);
    ensureFields(f, TEST_CONTENT);
    expect(f.cellsW).toBeGreaterThan(0);
    expect(f.soundLevel.length).toBe(sound.maxPulses);
  });
});
