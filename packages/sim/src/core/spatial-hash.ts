// Rejilla espacial uniforme reconstruida cada tick con counting sort: O(agentes + celdas), cero `new`.
// Toda consulta de vecinos pasa por aquí (nada O(n²)).
// Devuelve filas de la AgentTable: valen hasta el siguiente spawn/remove o rebuild.
// Orden de resultados determinista: celdas por filas (y, luego x) y, dentro de cada celda, fila ascendente.
import type { AgentTable } from '../world/agents';

export type SpatialHash = {
  /** Lado de la celda en tiles. */
  readonly cellSize: number;
  readonly cols: number;
  readonly rows: number;
  /** Inicio de cada celda en `sorted`; la celda c ocupa [cellStart[c], cellStart[c+1]). */
  readonly cellStart: Int32Array;
  /** Cursor de escritura durante el rebuild. */
  readonly cursor: Int32Array;
  /** Filas de agentes ordenadas por celda. */
  readonly sorted: Int32Array;
  /** Celda de cada fila en el último rebuild. */
  readonly cellOf: Int32Array;
};

/** Rejilla para un mapa de `width`×`height` tiles. Fuera del mapa se agrupa en la celda del borde. */
export function createSpatialHash(width: number, height: number, cellSize: number, capacity: number): SpatialHash {
  if (!(cellSize > 0)) throw new RangeError(`tamaño de celda no válido: ${cellSize}`);
  const cols = Math.max(1, Math.ceil(width / cellSize));
  const rows = Math.max(1, Math.ceil(height / cellSize));
  const cells = cols * rows;
  return {
    cellSize,
    cols,
    rows,
    cellStart: new Int32Array(cells + 1),
    cursor: new Int32Array(cells),
    sorted: new Int32Array(capacity),
    cellOf: new Int32Array(capacity),
  };
}

function cellCoord(v: number, cellSize: number, n: number): number {
  const c = Math.floor(v / cellSize);
  return c < 0 ? 0 : c >= n ? n - 1 : c;
}

export function rebuildSpatialHash(h: SpatialHash, t: AgentTable): void {
  const { cellStart, cursor, sorted, cellOf, cellSize, cols, rows } = h;
  const n = t.count;
  cellStart.fill(0);
  for (let i = 0; i < n; i++) {
    const c = cellCoord(t.y[i] ?? 0, cellSize, rows) * cols + cellCoord(t.x[i] ?? 0, cellSize, cols);
    cellOf[i] = c;
    cellStart[c + 1] = (cellStart[c + 1] ?? 0) + 1;
  }
  const cells = cursor.length;
  for (let c = 0; c < cells; c++) {
    const start = cellStart[c] ?? 0;
    cellStart[c + 1] = (cellStart[c + 1] ?? 0) + start;
    cursor[c] = start;
  }
  for (let i = 0; i < n; i++) {
    const c = cellOf[i] ?? 0;
    sorted[cursor[c] ?? 0] = i;
    cursor[c] = (cursor[c] ?? 0) + 1;
  }
}

/**
 * Escribe en `out` las filas a distancia ≤ r de (x, y), salvo `exclude`, y devuelve cuántas.
 * Si hay más que `out.length`, se queda con las primeras en el orden determinista.
 */
export function queryRadius(
  h: SpatialHash,
  t: AgentTable,
  x: number,
  y: number,
  r: number,
  out: Int32Array,
  exclude = -1,
): number {
  AT[0] = x;
  AT[1] = y;
  return queryAt(h, t, r, out, exclude);
}

/**
 * Vecinos a distancia ≤ r de la fila `i`, sin ella. Para bucles por agente: no pasa doubles sueltos
 * (V8 los encajaría en cada llamada no inlineada).
 */
export function queryNear(h: SpatialHash, t: AgentTable, i: number, r: number, out: Int32Array): number {
  AT[0] = t.x[i] ?? 0;
  AT[1] = t.y[i] ?? 0;
  return queryAt(h, t, r, out, i);
}

/** Punto de la consulta en curso: evita pasar (x, y) como argumentos. */
const AT = new Float64Array(2);

function queryAt(h: SpatialHash, t: AgentTable, r: number, out: Int32Array, exclude: number): number {
  const x = AT[0] ?? 0;
  const y = AT[1] ?? 0;
  const { cellStart, sorted, cellSize, cols, rows } = h;
  const r2 = r * r;
  const cx0 = cellCoord(x - r, cellSize, cols);
  const cx1 = cellCoord(x + r, cellSize, cols);
  const cy0 = cellCoord(y - r, cellSize, rows);
  const cy1 = cellCoord(y + r, cellSize, rows);
  const max = out.length;
  let found = 0;
  for (let cy = cy0; cy <= cy1; cy++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      const c = cy * cols + cx;
      const end = cellStart[c + 1] ?? 0;
      for (let k = cellStart[c] ?? 0; k < end; k++) {
        const i = sorted[k] ?? 0;
        if (i === exclude) continue;
        const dx = (t.x[i] ?? 0) - x;
        const dy = (t.y[i] ?? 0) - y;
        if (dx * dx + dy * dy > r2) continue;
        if (found === max) return found;
        out[found++] = i;
      }
    }
  }
  return found;
}
