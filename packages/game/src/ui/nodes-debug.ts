// Línea de micelio del overlay de debug: cuántos nodos hay y dónde está el más cercano al jugador.
// Lee solo el snapshot (NODE_CROP en la capa de cultivos); no decide nada del juego.
import { NODE_CROP, type SnapshotFrame } from '@barbecho/sim';

export type NodesSummary = { count: number; nearestX: number; nearestY: number };

export function createNodesSummary(): NodesSummary {
  return { count: 0, nearestX: -1, nearestY: -1 };
}

/** Recorre la granja del snapshot y deja el recuento y el nodo más cercano en `out` (−1 si no hay). */
export function summarizeNodes(frame: Readonly<SnapshotFrame>, out: NodesSummary): NodesSummary {
  out.count = 0;
  out.nearestX = -1;
  out.nearestY = -1;
  let best = Infinity;
  const n = frame.width * frame.height;
  for (let i = 0; i < n; i++) {
    if (frame.farmCrop[i] !== NODE_CROP) continue;
    out.count++;
    const x = i % frame.width;
    const y = (i - x) / frame.width;
    const d = (x - frame.playerX) ** 2 + (y - frame.playerY) ** 2;
    if (d < best) {
      best = d;
      out.nearestX = x;
      out.nearestY = y;
    }
  }
  return out;
}

/** «nodos 0» o «nodos 3 · más cercano 9,5». Texto de debug: no pasa por content/text. */
export function nodesLine(s: Readonly<NodesSummary>): string {
  return s.count === 0 ? 'nodos 0' : `nodos ${s.count} · más cercano ${s.nearestX},${s.nearestY}`;
}
