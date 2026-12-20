import { describe, expect, it } from 'vitest';
import { computeZones, insetsToBase, overlaps, TILED_ZONES, ZONE_NAMES, type Insets } from './zones';

const W = 480;
const H = 270;
const CASES: Insets[] = [
  { left: 0, right: 0, top: 0, bottom: 0 },
  { left: 22, right: 0, top: 0, bottom: 6 }, // notch a la izquierda
  { left: 0, right: 22, top: 0, bottom: 6 }, // notch a la derecha
  { left: 22, right: 22, top: 4, bottom: 8 },
];

describe('computeZones', () => {
  for (const ins of CASES) {
    const z = computeZones(W, H, ins);
    const name = JSON.stringify(ins);

    it(`no pisa una zona con otra cuando los márgenes son ${name}`, () => {
      for (let i = 0; i < TILED_ZONES.length; i++)
        for (let j = i + 1; j < TILED_ZONES.length; j++) {
          const a = TILED_ZONES[i]!;
          const b = TILED_ZONES[j]!;
          expect(overlaps(z[a], z[b]), `${a} pisa ${b}`).toBe(false);
        }
    });

    it(`deja cada zona dentro de la parte segura, en enteros y con tamaño, cuando los márgenes son ${name}`, () => {
      for (const n of ZONE_NAMES) {
        const r = z[n];
        for (const v of [r.x, r.y, r.w, r.h]) expect(Number.isInteger(v), n).toBe(true);
        expect(r.w, n).toBeGreaterThan(0);
        expect(r.h, n).toBeGreaterThan(0);
        expect(r.x, n).toBeGreaterThanOrEqual(ins.left);
        expect(r.y, n).toBeGreaterThanOrEqual(ins.top);
        expect(r.x + r.w, n).toBeLessThanOrEqual(W - ins.right);
        expect(r.y + r.h, n).toBeLessThanOrEqual(H - ins.bottom);
      }
    });
  }

  it('da a la franja sitio para al menos seis botones cuando hay notch a los dos lados', () => {
    expect(computeZones(W, H, CASES[3]).strip.w).toBeGreaterThanOrEqual(6 * 26);
  });
});

describe('insetsToBase', () => {
  const viewport = { width: 2400, height: 1080 };

  it('pasa el notch a px base redondeando hacia arriba cuando el lienzo llena la pantalla', () => {
    // 1920×1080 centrado en 2400: 240 px de franja negra a cada lado, escala 4.
    const canvas = { left: 240, top: 0, width: 1920, height: 1080 };
    expect(insetsToBase({ left: 300, right: 0, top: 0, bottom: 50 }, canvas, viewport, 480)).toEqual({
      left: 15,
      right: 0,
      top: 0,
      bottom: 13,
    });
  });

  it('da 0 cuando la franja negra del escalado ya tapa el notch', () => {
    const canvas = { left: 240, top: 0, width: 1920, height: 1080 };
    expect(insetsToBase({ left: 100, right: 100, top: 0, bottom: 0 }, canvas, viewport, 480)).toEqual({
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
    });
  });
});
