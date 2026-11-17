// Forma de los charcos en px de mundo, como rectángulos que un Graphics pinta tal cual (sin asignar): una elipse
// por casilla hecha de filas de píxeles, con tamaño y centro variados por un hash del tile (estable, sin azar),
// puentes entre vecinos y un relleno donde se juntan cuatro, para que una hondonada encharcada sea una sola mancha.
// Puro: se prueba sin Phaser.
import { puddleWidth } from './soil-read';

/** Un charco se ve en perspectiva: más ancho que alto. */
export const PUDDLE_ASPECT = 0.75;
/** Grosor de un puente respecto al lado más estrecho de los dos charcos que une. */
const BRIDGE = 0.6;

export type PuddleRects = {
  /** (x, y, w, h) por rectángulo en las primeras 4·`count` filas. */
  readonly rects: Float32Array;
  count: number;
  /** (x, y) del brillo de cada charco hondo en las primeras 2·`glintCount` filas. */
  readonly glints: Float32Array;
  glintCount: number;
};

export function createPuddleRects(maxRects: number, maxGlints: number): PuddleRects {
  return { rects: new Float32Array(maxRects * 4), count: 0, glints: new Float32Array(maxGlints * 2), glintCount: 0 };
}

function hash(i: number): number {
  let h = Math.imul(i + 1, 0x9e3779b1);
  h ^= h >>> 15;
  return Math.imul(h, 0x85ebca77) >>> 0;
}

/** Desplazamiento (−2…2 px) del centro y variación del ancho (−3…3 px) de la casilla `i`. */
export function jitterX(i: number): number {
  return (hash(i) % 5) - 2;
}
export function jitterY(i: number): number {
  return ((hash(i) >>> 8) % 5) - 2;
}
export function jitterW(i: number): number {
  return ((hash(i) >>> 16) % 7) - 3;
}

function rect(out: PuddleRects, x: number, y: number, w: number, h: number): void {
  if (w <= 0 || h <= 0) return;
  const at = out.count * 4;
  if (at + 3 >= out.rects.length) return;
  out.rects[at] = x;
  out.rects[at + 1] = y;
  out.rects[at + 2] = w;
  out.rects[at + 3] = h;
  out.count++;
}

const widthOf = (levels: Uint8Array, i: number): number => puddleWidth(levels[i] ?? 0) + jitterW(i);
const heightOf = (levels: Uint8Array, i: number): number => Math.round(widthOf(levels, i) * PUDDLE_ASPECT);

/** Rellena `out` con los charcos de `levels` (nivel por tile, 0 = no hay) en un mapa de `width` × `height` tiles. */
export function buildPuddleRects(
  out: PuddleRects,
  levels: Uint8Array,
  width: number,
  height: number,
  tile: number,
): void {
  out.count = 0;
  out.glintCount = 0;
  const cx = (i: number): number => (i % width) * tile + tile / 2 + jitterX(i);
  const cy = (i: number): number => Math.floor(i / width) * tile + tile / 2 + jitterY(i);
  for (let i = 0; i < width * height; i++) {
    const level = levels[i] ?? 0;
    if (level === 0) continue;
    const x = i % width;
    const y = (i - x) / width;
    const w = widthOf(levels, i);
    const h = heightOf(levels, i);
    const ex = cx(i);
    const ey = cy(i);
    // Elipse en filas de píxel: nítida como el resto del pixel art.
    const top = Math.round(ey - h / 2);
    for (let k = 0; k < h; k++) {
      const ry = (k + 0.5 - h / 2) / (h / 2);
      const half = Math.round((w / 2) * Math.sqrt(Math.max(0, 1 - ry * ry)));
      rect(out, Math.round(ex) - half, top + k, half * 2, 1);
    }
    if (level > 1) {
      const g = out.glintCount * 2;
      if (g + 1 < out.glints.length) {
        out.glints[g] = Math.round(ex - w / 4);
        out.glints[g + 1] = Math.round(ey - h / 4);
        out.glintCount++;
      }
    }
    const right = x < width - 1 && (levels[i + 1] ?? 0) > 0;
    const down = y < height - 1 && (levels[i + width] ?? 0) > 0;
    if (right) {
      const j = i + 1;
      const t = Math.round(Math.min(h, heightOf(levels, j)) * BRIDGE);
      rect(out, Math.round(ex), Math.round((ey + cy(j)) / 2 - t / 2), Math.round(cx(j) - ex), t);
    }
    if (down) {
      const j = i + width;
      const t = Math.round(Math.min(w, widthOf(levels, j)) * BRIDGE);
      rect(out, Math.round((ex + cx(j)) / 2 - t / 2), Math.round(ey), t, Math.round(cy(j) - ey));
    }
    if (right && down && (levels[i + width + 1] ?? 0) > 0) {
      // Cuatro charcos en 2×2: el rectángulo que abarca sus cuatro centros tapa el hueco del medio.
      const r = i + 1;
      const d = i + width;
      const dr = d + 1;
      const x0 = Math.round(Math.min(ex, cx(d)));
      const x1 = Math.round(Math.max(cx(r), cx(dr)));
      const y0 = Math.round(Math.min(ey, cy(r)));
      const y1 = Math.round(Math.max(cy(d), cy(dr)));
      rect(out, x0, y0, x1 - x0, y1 - y0);
    }
  }
}
