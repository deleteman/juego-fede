import { describe, expect, it } from 'vitest';
import {
  MOISTURE_LEVELS,
  moistureAlpha,
  moistureLevel,
  PUDDLE_LEVELS,
  puddleLevel,
  puddleWidth,
  shadeAlpha,
} from './soil-read';

describe('soil-read', () => {
  it('cuantiza la humedad en niveles y no oscurece la pradera a su humedad de base', () => {
    expect(moistureLevel(0)).toBe(0);
    expect(moistureLevel(255)).toBe(MOISTURE_LEVELS - 1);
    expect(moistureAlpha(moistureLevel(Math.round(0.45 * 255)))).toBeLessThan(0.02);
    expect(moistureAlpha(MOISTURE_LEVELS - 1)).toBeGreaterThan(0.3);
    // Tras una lluvia el suelo solo sube uno o dos niveles: tiene que notarse ya en el primero.
    expect(moistureAlpha(moistureLevel(Math.round(0.6 * 255)))).toBeGreaterThan(0.12);
  });

  it('oscurece más cuanto más húmedo', () => {
    for (let l = 1; l < MOISTURE_LEVELS; l++) expect(moistureAlpha(l)).toBeGreaterThanOrEqual(moistureAlpha(l - 1));
  });

  it('pinta cualquier charco con al menos el nivel 1 y los hondos más anchos que un tile', () => {
    expect(puddleLevel(0)).toBe(0);
    expect(puddleLevel(1)).toBe(1);
    expect(puddleLevel(255)).toBe(PUDDLE_LEVELS);
    expect(puddleWidth(PUDDLE_LEVELS)).toBeGreaterThan(16);
  });

  it('acota la sombra entre 0 y su máximo', () => {
    expect(shadeAlpha(-1)).toBe(0);
    expect(shadeAlpha(2)).toBe(shadeAlpha(1));
  });
});
