// Luces que atraen: la ventana encendida del hogar (hearth.ts) y, de noche, los focos encendidos (traps.ts). El zombie
// que tiene una a la vista (a su alcance y sin muros por medio) acude a la más cercana.
// Fuera del bucle de zombies.ts (presupuesto de inlining de V8); lee y escribe los Float64Array LURES y LURED.
import { wallsBetweenTiles } from '../core/line-of-sight';
import type { TickCtx } from '../tick';
import type { TreeLayers } from '../world/trees';
import { BEHAVIOR, trapScratch } from '../world/traps-graph';
import { NO_EVENT, type World } from '../world/world';
import { siteDef } from '../world/sites';
import { ZSTATE, type Zombies } from '../world/zombies';

/** Luces que se miran por tick como mucho (límite de trabajo, no de balance): el resto no atrae ese tick. */
export const MAX_LURES = 8;
/** Por luz: [x, y, tile x, tile y, alcance², memC, fuente (0 = ventana, 1 + tipo de componente), tile]. */
const STRIDE = 8;
export const LURES = new Float64Array(MAX_LURES * STRIDE);
/** Zombies que acudieron a cada luz este tick (salían de deriva o rebaño). */
export const LURED = new Int32Array(MAX_LURES);

function put(k: number, tx: number, ty: number, range2: number, cause: number, source: number, width: number): void {
  const o = k * STRIDE;
  LURES[o] = tx + 0.5;
  LURES[o + 1] = ty + 0.5;
  LURES[o + 2] = tx;
  LURES[o + 3] = ty;
  LURES[o + 4] = range2;
  LURES[o + 5] = cause + 1; // memC = id + 1 (causeRef): la horda se agrupa por la luz
  LURES[o + 6] = source;
  LURES[o + 7] = ty * width + tx;
}

/**
 * Prepara LURES con las luces que atraen este tick y pone LURED a 0. Devuelve cuántas hay.
 * Una vez por tick, fuera del bucle por zombie.
 */
export function gatherLures(world: World, ctx: TickCtx, night: boolean): number {
  LURED.fill(0);
  const width = ctx.content.terrain.width;
  let n = 0;
  const h = world.sites.hearth;
  for (let k = 0; k < h.length && n < MAX_LURES; k++) {
    const lit = h[k] ?? NO_EVENT;
    const def = siteDef(ctx.content, k);
    if (lit === NO_EVENT || def === undefined) continue;
    const [wx, wy] = def.window;
    put(n++, wx, wy, def.hearth.sightTiles * def.hearth.sightTiles, lit, 0, width);
  }
  const t = world.traps;
  if (!night || t.count === 0) return n;
  const s = trapScratch(t, ctx.content);
  for (let r = 0; r < t.count && n < MAX_LURES; r++) {
    const kind = t.kind[r] ?? 0;
    if (s.behavior[kind] !== BEHAVIOR.spotlight || t.out[r] !== 1) continue;
    put(n++, t.x[r] ?? 0, t.y[r] ?? 0, s.sight2[kind] ?? 0, t.cause[r] ?? 0, 1 + kind, width);
  }
  return n;
}

/**
 * Si la fila `i` ve alguna de las `count` luces de LURES, recuerda la más cercana y va a investigarla.
 * Devuelve su índice + 1, o 0 si no ve ninguna.
 */
export function seesLure(terrain: TreeLayers, z: Zombies, i: number, tick: number, count: number): number {
  const t = z.agents;
  const x = t.x[i] ?? 0;
  const y = t.y[i] ?? 0;
  const tx = Math.floor(x) | 0;
  const ty = Math.floor(y) | 0;
  let best = -1;
  let bestD = 0;
  for (let k = 0; k < count; k++) {
    const o = k * STRIDE;
    const dx = (LURES[o] ?? 0) - x;
    const dy = (LURES[o + 1] ?? 0) - y;
    const d = dx * dx + dy * dy;
    if (d > (LURES[o + 4] ?? 0) || (best >= 0 && d >= bestD)) continue;
    if (wallsBetweenTiles(terrain, tx, ty, (LURES[o + 2] ?? 0) | 0, (LURES[o + 3] ?? 0) | 0, 1) !== 0) continue;
    best = k;
    bestD = d;
  }
  if (best < 0) return 0;
  const o = best * STRIDE;
  t.memX[i] = LURES[o] ?? x;
  t.memY[i] = LURES[o + 1] ?? y;
  t.memT[i] = tick;
  t.memC[i] = LURES[o + 5] ?? 0;
  t.state[i] = ZSTATE.investigate;
  return best + 1;
}

/** Emite un `zombies.lured` por luz que atrajo a alguien. actors: [cuántos, fuente, tile]; cause: lo que la encendió. */
export function emitLured(ctx: TickCtx, count: number, type: string): void {
  for (let k = 0; k < count; k++) {
    const many = LURED[k] ?? 0;
    if (many === 0) continue;
    const o = k * STRIDE;
    ctx.emit({
      type,
      actors: [many, LURES[o + 6] ?? 0, LURES[o + 7] ?? 0],
      cause: (LURES[o + 5] ?? 1) - 1,
    });
  }
}
