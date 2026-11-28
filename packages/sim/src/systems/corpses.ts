// Cadáveres (3.2b): cada muerte por arma o trampa deja uno en su casilla. Una pila de `corpses.blockAt` o más choca
// con todos y saca a quien esté encima; en un foso no choca, pero lo llena y, lleno, deja de tumbar. La pila suma
// materia orgánica al micelio (mycelium.ts); la cal y el fuego la limpian.
// Toca: zombies y jugador (choque, desalojo), traps (el foso lleno), mycelium (materia orgánica) y la Crónica.
import type { SimContent, TickCtx } from '../tick';
import { BEHAVIOR, trapScratch } from '../world/traps-graph';
import { restoreSolid, treeLayers, type TreeLayers } from '../world/trees';
import { ensureCorpsesSize } from '../world/corpses';
import { NO_EVENT, type World } from '../world/world';

export const CORPSE_EVENTS = {
  /** actors: [tile, cadáveres]; cause: la muerte que la hizo chocar. */
  blocked: 'corpse.blocked',
  /** actors: [tipo de foso, tile]; cause: la muerte que lo llenó. */
  pitFull: 'corpse.pit-full',
  /** actors: [tile, cadáveres, CLEARED_BY]; cause: quien los limpia (cal o fuego). */
  cleared: 'corpse.cleared',
} as const;

/** Radio (tiles) en que se busca una casilla libre para quien queda dentro de una pila que empieza a chocar. */
const CLEAR_RADIUS = 4;
const OUT = new Int32Array(1);

/** Fila + 1 del foso que ocupa el tile, o 0. */
function pitAt(world: World, content: SimContent, tile: number): number {
  const s = trapScratch(world.traps, content);
  const n = (s.tileNode[tile] ?? 0) - 1;
  if (n < 0) return 0;
  return s.behavior[world.traps.kind[n] ?? 0] === BEHAVIOR.pit ? n + 1 : 0;
}

/** ¿El foso de la fila `n` ya no admite más cadáveres? */
export function pitFull(world: World, content: SimContent, n: number, tile: number): boolean {
  const s = trapScratch(world.traps, content);
  return (world.corpses.pile[tile] ?? 0) >= (s.capacity[world.traps.kind[n] ?? 0] ?? 0);
}

/** Un cadáver más en el tile; `id` es el evento de la muerte. */
export function addCorpse(world: World, ctx: TickCtx, tile: number, id: number): void {
  const c = world.corpses;
  if (tile < 0 || tile >= c.pile.length) return;
  const before = c.pile[tile] ?? 0;
  if (before === 255) return;
  const pile = before + 1;
  c.pile[tile] = pile;
  c.event[tile] = id;
  if (before === 0) c.count++;
  const pit = pitAt(world, ctx.content, tile);
  if (pit > 0) {
    const n = pit - 1;
    const kind = world.traps.kind[n] ?? 0;
    if (pile === (trapScratch(world.traps, ctx.content).capacity[kind] ?? 0)) {
      ctx.emit({ type: CORPSE_EVENTS.pitFull, actors: [kind, tile], cause: id });
    }
    return; // en el foso no choca: lo llena
  }
  if (pile !== ctx.content.corpses.blockAt) return;
  const trees = world.trees;
  trees.heaped[tile] = 1;
  const layers = treeLayers(trees, ctx.content);
  restoreSolid(layers, trees, tile);
  ctx.emit({ type: CORPSE_EVENTS.blocked, actors: [tile, pile], cause: id });
  evict(world, layers, tile);
}

/** Limpia la pila del tile (cal o fuego); `by` es CLEARED_BY. */
export function clearCorpses(world: World, ctx: TickCtx, tile: number, by: number, cause: number): void {
  const c = world.corpses;
  const pile = c.pile[tile] ?? 0;
  if (pile === 0) return;
  c.pile[tile] = 0;
  c.event[tile] = NO_EVENT;
  c.count--;
  const trees = world.trees;
  if (trees.heaped[tile] === 1) {
    trees.heaped[tile] = 0;
    restoreSolid(treeLayers(trees, ctx.content), trees, tile);
  }
  ctx.emit({ type: CORPSE_EVENTS.cleared, actors: [tile, pile, by], cause });
}

/** Al cargar: dimensiona la tabla y rehace qué pilas chocan (fuera de los fosos). */
export function ensureCorpses(world: World, content: SimContent): void {
  const c = world.corpses;
  ensureCorpsesSize(c, content);
  const trees = world.trees;
  trees.heaped.fill(0);
  if (c.count === 0) return;
  const layers = treeLayers(trees, content);
  for (let i = 0; i < c.pile.length; i++) {
    if ((c.pile[i] ?? 0) < content.corpses.blockAt || pitAt(world, content, i) > 0) continue;
    trees.heaped[i] = 1;
    restoreSolid(layers, trees, i);
  }
}

/** Saca al jugador y a los zombies que estén sobre el tile a la casilla libre más cercana. */
function evict(world: World, layers: TreeLayers, tile: number): void {
  const w = layers.width;
  const p = world.player;
  if (Math.floor(p.y) * w + Math.floor(p.x) === tile && nearestFree(layers, tile)) {
    const j = OUT[0] ?? 0;
    p.x = (j % w) + 0.5;
    p.y = Math.floor(j / w) + 0.5;
  }
  const z = world.zombies.agents;
  for (let i = 0; i < z.count; i++) {
    if (Math.floor(z.y[i] ?? 0) * w + Math.floor(z.x[i] ?? 0) !== tile || !nearestFree(layers, tile)) continue;
    const j = OUT[0] ?? 0;
    z.x[i] = (j % w) + 0.5;
    z.y[i] = Math.floor(j / w) + 0.5;
  }
}

/** Deja en OUT[0] la casilla sin nada que choque más cercana a `tile`; false si no hay en CLEAR_RADIUS. */
function nearestFree(layers: TreeLayers, tile: number): boolean {
  const { width, height, solid } = layers;
  const fx = tile % width;
  const fy = (tile - fx) / width;
  let best = -1;
  let bestD = 1 << 30;
  for (let dy = -CLEAR_RADIUS; dy <= CLEAR_RADIUS; dy++) {
    for (let dx = -CLEAR_RADIUS; dx <= CLEAR_RADIUS; dx++) {
      const tx = fx + dx;
      const ty = fy + dy;
      if (tx < 0 || ty < 0 || tx >= width || ty >= height) continue;
      const j = ty * width + tx;
      if (solid[j] !== 0) continue;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = j;
      }
    }
  }
  if (best < 0) return false;
  OUT[0] = best;
  return true;
}
