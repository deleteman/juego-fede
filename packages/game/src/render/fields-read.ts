// Lectura de los campos de la sim para el overlay de debug (fields-overlay.ts): qué rejilla toca, su máximo visible
// y su pintado en RGBA, un píxel por celda. Puro: sin Phaser, testeable.
import type { FieldView } from '@barbecho/sim';

/** Ciclo del overlay: apagado → olor → esporas → luz. */
export const FIELD_MODE = { off: 0, smell: 1, spores: 2, light: 3 } as const;
export type FieldMode = (typeof FIELD_MODE)[keyof typeof FIELD_MODE];
export const FIELD_MODE_COUNT = 4;
/** Etiqueta en la línea del debug (texto de herramienta, no de juego). */
export const FIELD_LABEL = ['—', 'olor', 'esporas', 'luz'] as const;

/** Color por campo: olor ámbar, esporas violeta, luz amarillo pálido. */
const FIELD_RGB: readonly (readonly [number, number, number])[] = [
  [0, 0, 0],
  [0xe0, 0x8a, 0x2c],
  [0xb0, 0x5c, 0xe8],
  [0xff, 0xf0, 0x9a],
];
/** Opacidad de la celda más intensa: deja ver el mapa debajo. */
const MAX_ALPHA = 0.7;
/** Por debajo de esto el campo se considera vacío (evita normalizar ruido de coma flotante). */
const EPSILON = 1e-4;

/** Línea del debug: campo visible y su máximo crudo (lo que vale el color más intenso). */
export function fieldLine(mode: FieldMode, max: number): string {
  return mode === FIELD_MODE.off
    ? 'campos — (F4 o tocar)'
    : `campo ${FIELD_LABEL[mode] ?? '—'}  máx ${max.toPrecision(3)}`;
}

export function nextFieldMode(mode: FieldMode): FieldMode {
  return ((mode + 1) % FIELD_MODE_COUNT) as FieldMode;
}

export function fieldPlane(view: Readonly<FieldView>, mode: FieldMode): Float32Array | null {
  if (mode === FIELD_MODE.smell) return view.smell;
  if (mode === FIELD_MODE.spores) return view.spores;
  if (mode === FIELD_MODE.light) return view.light;
  return null;
}

/** Máximo crudo de las `n` primeras celdas (0 si el campo está vacío). */
export function fieldMax(plane: Float32Array, n: number): number {
  let max = 0;
  for (let i = 0; i < n; i++) max = Math.max(max, plane[i] ?? 0);
  return max;
}

/** Pinta `n` celdas en `rgba` normalizadas a `max`; con el campo vacío queda todo transparente. */
export function paintField(
  plane: Float32Array,
  n: number,
  max: number,
  mode: FieldMode,
  rgba: Uint8ClampedArray,
): void {
  const rgb = FIELD_RGB[mode] ?? FIELD_RGB[0] ?? [0, 0, 0];
  const scale = max > EPSILON ? (MAX_ALPHA * 255) / max : 0;
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    rgba[o] = rgb[0];
    rgba[o + 1] = rgb[1];
    rgba[o + 2] = rgb[2];
    rgba[o + 3] = Math.round(Math.max(0, plane[i] ?? 0) * scale);
  }
}
