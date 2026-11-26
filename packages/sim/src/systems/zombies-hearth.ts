// La ventana encendida del hogar (hearth.ts) se ve de lejos: el zombie que la tiene a la vista acude a ella.
// Fuera del bucle de zombies.ts (presupuesto de inlining de V8); lee y escribe el Float64Array LURE.
import { wallsBetweenTiles } from '../core/line-of-sight';
import type { TickCtx } from '../tick';
import type { TreeLayers } from '../world/trees';
import { NO_EVENT, type World } from '../world/world';
import { siteDef } from '../world/sites';
import { ZSTATE, type Zombies } from '../world/zombies';

/** Ventana encendida: [x, y, tile x, tile y, alcance², memC]. */
export const LURE = new Float64Array(6);

/**
 * Prepara LURE con la ventana del hogar encendido (como mucho uno: el jugador solo está dentro de una casa).
 * Devuelve 1 si hay una, 0 si no. Una vez por tick, fuera del bucle por zombie.
 */
export function litWindow(world: World, ctx: TickCtx): number {
  const h = world.sites.hearth;
  for (let k = 0; k < h.length; k++) {
    const lit = h[k] ?? NO_EVENT;
    const def = siteDef(ctx.content, k);
    if (lit === NO_EVENT || def === undefined) continue;
    const [wx, wy] = def.window;
    LURE[0] = wx + 0.5;
    LURE[1] = wy + 0.5;
    LURE[2] = wx;
    LURE[3] = wy;
    LURE[4] = def.hearth.sightTiles * def.hearth.sightTiles;
    LURE[5] = lit + 1; // memC = id + 1 (causeRef): la horda se agrupa por el hogar
    return 1;
  }
  return 0;
}

/**
 * Si la fila `i` ve la ventana de LURE (a su alcance y sin muros por medio), la recuerda y va a investigarla.
 * Devuelve 1 si la vio.
 */
export function seesWindow(terrain: TreeLayers, z: Zombies, i: number, tick: number): number {
  const t = z.agents;
  const x = t.x[i] ?? 0;
  const y = t.y[i] ?? 0;
  const dx = (LURE[0] ?? 0) - x;
  const dy = (LURE[1] ?? 0) - y;
  if (dx * dx + dy * dy > (LURE[4] ?? 0)) return 0;
  const tx = Math.floor(x) | 0;
  const ty = Math.floor(y) | 0;
  if (wallsBetweenTiles(terrain, tx, ty, (LURE[2] ?? 0) | 0, (LURE[3] ?? 0) | 0, 1) !== 0) return 0;
  t.memX[i] = LURE[0] ?? x;
  t.memY[i] = LURE[1] ?? y;
  t.memT[i] = tick;
  t.memC[i] = LURE[5] ?? 0;
  t.state[i] = ZSTATE.investigate;
  return 1;
}
