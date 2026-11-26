// Descarte por cámara: Phaser procesa cada objeto visible en cada frame aunque caiga fuera de la vista, así que lo
// que está lejos se oculta. Lo fijo (troncos) se agrupa en trozos y solo se recalcula al cambiar de trozo; lo que se
// mueve (agentes) se mira por frame. El margen evita que algo aparezca de golpe en el borde (la vista es la del
// frame anterior: la cámara sigue al jugador con un frame de retraso).

/** Rectángulo de la vista en px del mundo (`camera.worldView` lo cumple). */
export type ViewRect = Readonly<{ x: number; y: number; right: number; bottom: number }>;

/** Lado del trozo en tiles para lo fijo. */
export const CULL_CHUNK_TILES = 8;
/** Margen alrededor de la vista, en tiles. */
export const CULL_MARGIN_TILES = 2;

/** true si (x, y) en px cae dentro de la vista ampliada `marginPx` por cada lado. */
export function inView(view: ViewRect, x: number, y: number, marginPx: number): boolean {
  return x >= view.x - marginPx && x <= view.right + marginPx && y >= view.y - marginPx && y <= view.bottom + marginPx;
}

/**
 * Trozos que toca la vista con su margen: escribe en `out` [cx0, cy0, cx1, cy1] (inclusive) y devuelve true si
 * cambian respecto a lo que ya había en `out`.
 */
export function viewChunks(view: ViewRect, tilePx: number, out: Int32Array): boolean {
  const span = CULL_CHUNK_TILES * tilePx;
  const margin = CULL_MARGIN_TILES * tilePx;
  const cx0 = Math.floor((view.x - margin) / span);
  const cy0 = Math.floor((view.y - margin) / span);
  const cx1 = Math.floor((view.right + margin) / span);
  const cy1 = Math.floor((view.bottom + margin) / span);
  if (out[0] === cx0 && out[1] === cy0 && out[2] === cx1 && out[3] === cy1) return false;
  out[0] = cx0;
  out[1] = cy0;
  out[2] = cx1;
  out[3] = cy1;
  return true;
}

/** true si el tile (tx, ty) cae en el rango de trozos de `range` ([cx0, cy0, cx1, cy1]). */
export function tileInChunks(range: Int32Array, tx: number, ty: number): boolean {
  const cx = Math.floor(tx / CULL_CHUNK_TILES);
  const cy = Math.floor(ty / CULL_CHUNK_TILES);
  return cx >= (range[0] ?? 0) && cx <= (range[2] ?? -1) && cy >= (range[1] ?? 0) && cy <= (range[3] ?? -1);
}
