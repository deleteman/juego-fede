// Levantar (ADR 0004): con las manos, a alcance de la huella de un solar. Mientras falte leña de la etapa, cada golpe
// aporta una unidad de la mochila; después, cada golpe martilla. Todos suenan donde se golpea.
// Toca: storage (gasta la leña), fields (el golpe suena; los muros cortan sonido y luz), zombies (los muros tapan la
// vista) y rest (la casa en pie es refugio de verdad).
import type { Command } from '../core/commands';
import type { TickCtx } from '../tick';
import { emitSound, markLightDirty } from '../world/fields';
import { isBuilt, siteAtTile, siteDef, stampWalls, wallsUp, type SiteDef } from '../world/sites';
import { NO_TILE, unitsOf } from '../world/storage';
import { SOLID_ZOMBIES, treeLayers } from '../world/trees';
import type { World } from '../world/world';
import { takeUnits } from './storage-ops';
import { storageTables } from './storage-tables';
import { targetTile, TOOL_EVENTS, TOOL_REJECT } from './tool-commands';

export const SITE_EVENTS = {
  /** Golpe que aporta leña (actors: [solar en siteOrder, etapa, leña que falta, tile golpeado]). */
  supplied: 'site.supplied',
  /** Martillazo que no termina la etapa (actors: [solar, etapa, golpes que quedan, tile]). */
  hit: 'site.hit',
  /** Etapa terminada, no la última (actors: [solar, etapa terminada, 1 si con ella se alzan los muros, tile]). */
  stage: 'site.stage',
  /** Última etapa terminada: el solar está en pie (actors: [solar, etapa terminada, 0, tile]). */
  built: 'site.built',
} as const;

export function applyBuild(world: World, ctx: TickCtx, cmd: Extract<Command, { type: 'build' }>): void {
  const i = targetTile(world, ctx, cmd);
  if (i < 0 || world.player.sleeping === 1) return;
  const content = ctx.content;
  const k = siteAtTile(content, cmd.x, cmd.y);
  const def = k < 0 ? undefined : siteDef(content, k);
  if (def === undefined) {
    ctx.emit({ type: TOOL_EVENTS.rejected, actors: [TOOL_REJECT.noSite], cause: null });
    return;
  }
  const sites = world.sites;
  const stage = sites.stage[k] ?? 0;
  const step = def.stages[stage];
  if (step === undefined || isBuilt(def, stage)) {
    ctx.emit({ type: TOOL_EVENTS.rejected, actors: [TOOL_REJECT.built], cause: null });
    return;
  }
  const done = sites.progress[k] ?? 0;
  let id: number;
  if (done < step.wood) {
    const carried = storageTables(content).carried;
    if (unitsOf(world.storage, def.item, carried, NO_TILE) < 1) {
      ctx.emit({ type: TOOL_EVENTS.rejected, actors: [TOOL_REJECT.noItem], cause: null });
      return;
    }
    takeUnits(world.storage, def.item, carried, NO_TILE, 1);
    sites.progress[k] = done + 1;
    id = ctx.emit({ type: SITE_EVENTS.supplied, actors: [k, stage, step.wood - done - 1, i], cause: null });
  } else if (done + 1 < step.wood + step.hits) {
    sites.progress[k] = done + 1;
    id = ctx.emit({ type: SITE_EVENTS.hit, actors: [k, stage, step.wood + step.hits - done - 1, i], cause: null });
  } else {
    const next = stage + 1;
    sites.stage[k] = next;
    sites.progress[k] = 0;
    const raised = wallsUp(def, next) && !wallsUp(def, stage);
    const closed = isBuilt(def, next);
    id = closed
      ? ctx.emit({ type: SITE_EVENTS.built, actors: [k, stage, 0, i], cause: null })
      : ctx.emit({ type: SITE_EVENTS.stage, actors: [k, stage, raised ? 1 : 0, i], cause: null });
    // Cada etapa cambia lo que choca (muñones que se recogen, muros, muebles); los muros también la luz.
    stampWalls(sites, world.trees, content);
    if (raised || closed) markLightDirty(world.fields);
    clearWalls(world, ctx, def);
  }
  if (def.hitNoise > 0) emitSound(world.fields, content.fields.sound, cmd.x + 0.5, cmd.y + 0.5, def.hitNoise, id);
}

/** Radio máximo (tiles) en que se busca una casilla libre para quien queda dentro de algo sólido al alzarse. */
const CLEAR_RADIUS = 4;
const CLEAR_OUT = { x: 0, y: 0 };

/**
 * Al terminar una etapa, quien estaba de pie sobre una casilla que ahora choca (muro, mueble) (el jugador o un zombie) sale a la casilla
 * libre más cercana, mejor fuera de la casa que dentro: un muro de tres filas no deja salir a pie. Al cerrarse la
 * puerta (solar en pie), el zombie que estaba en ella sale igual; el jugador la abre y se queda. Lo explica el
 * `site.stage` o `site.built` de esa etapa.
 */
function clearWalls(world: World, ctx: TickCtx, def: SiteDef): void {
  const solid = treeLayers(world.trees, ctx.content).solid;
  const p = world.player;
  if (freeTileFor(world, solid, def, p.x, p.y, true, CLEAR_OUT)) {
    p.x = CLEAR_OUT.x;
    p.y = CLEAR_OUT.y;
  }
  const t = world.zombies.agents;
  for (let i = 0; i < t.count; i++) {
    if (!freeTileFor(world, solid, def, t.x[i] ?? 0, t.y[i] ?? 0, false, CLEAR_OUT)) continue;
    t.x[i] = CLEAR_OUT.x;
    t.y[i] = CLEAR_OUT.y;
  }
}

/**
 * Si (x, y) cae en algo sólido (o en la puerta cerrada, salvo para el jugador, que la abre), deja en `out` el
 * centro de la casilla libre más cercana y devuelve true. La casilla libre no choca con nadie.
 */
function freeTileFor(
  world: World,
  solid: Uint8Array,
  def: SiteDef,
  x: number,
  y: number,
  opensDoor: boolean,
  out: { x: number; y: number },
): boolean {
  const { width, height } = world.trees;
  const fx = Math.floor(x);
  const fy = Math.floor(y);
  const here = solid[fy * width + fx] ?? 0;
  if (here === 0 || (opensDoor && here === SOLID_ZOMBIES)) return false;
  const [ix, iy, iw, ih] = def.interior;
  let best = -1;
  let bestScore = Infinity;
  for (let dy = -CLEAR_RADIUS; dy <= CLEAR_RADIUS; dy++) {
    for (let dx = -CLEAR_RADIUS; dx <= CLEAR_RADIUS; dx++) {
      const tx = fx + dx;
      const ty = fy + dy;
      if (tx < 0 || ty < 0 || tx >= width || ty >= height || solid[ty * width + tx] !== 0) continue;
      const inside = tx >= ix && ty >= iy && tx < ix + iw && ty < iy + ih;
      // Fuera gana a dentro con la misma distancia o hasta dos casillas más lejos.
      const score = dx * dx + dy * dy + (inside ? 8 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = ty * width + tx;
      }
    }
  }
  if (best < 0) return false;
  out.x = (best % width) + 0.5;
  out.y = Math.floor(best / width) + 0.5;
  return true;
}
