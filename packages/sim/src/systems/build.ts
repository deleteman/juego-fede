// Levantar (ADR 0004): con las manos, a alcance de la huella de un solar. Mientras falte leña de la etapa, cada golpe
// aporta una unidad de la mochila; después, cada golpe martilla. Todos suenan donde se golpea.
// Toca: storage (gasta la leña), fields (el golpe suena; los muros cortan sonido y luz), zombies (los muros tapan la
// vista) y rest (la casa en pie es refugio de verdad).
import type { Command } from '../core/commands';
import type { TickCtx } from '../tick';
import { emitSound, markLightDirty } from '../world/fields';
import { isBuilt, siteAtTile, siteDef, stampWalls, wallsUp } from '../world/sites';
import { NO_TILE, unitsOf } from '../world/storage';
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
    id = isBuilt(def, next)
      ? ctx.emit({ type: SITE_EVENTS.built, actors: [k, stage, 0, i], cause: null })
      : ctx.emit({ type: SITE_EVENTS.stage, actors: [k, stage, raised ? 1 : 0, i], cause: null });
    if (raised) {
      stampWalls(sites, world.trees, content);
      markLightDirty(world.fields);
    }
  }
  if (def.hitNoise > 0) emitSound(world.fields, content.fields.sound, cmd.x + 0.5, cmd.y + 0.5, def.hitNoise, id);
}
