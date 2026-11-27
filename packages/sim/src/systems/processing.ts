// Procesado: cada trabajo termina en su tick y deja la salida en la mochila o, si el jugador se fue, en el suelo.
// Toca: storage (consume y produce pilas), player (alcance), fields (la estación ruidosa suena mientras trabaja,
// con el `process.started` como causa: de noche atrae) y, más adelante, economy (baseValue).
import type { TickCtx } from '../tick';
import { emitSound } from '../world/fields';
import { removeJob } from '../world/processing';
import type { World } from '../world/world';
import { processingTables } from './processing-tables';
import { depositOutput } from './storage-ops';
import { storageTables } from './storage-tables';

export const PROCESS_EVENTS = {
  started: 'process.started',
  done: 'process.done',
  rejected: 'process.rejected',
} as const;

export function updateProcessing(world: World, ctx: TickCtx): void {
  const p = world.processing;
  // Hacia atrás: removeJob trae el último trabajo al hueco, que ya se revisó.
  for (let i = p.count - 1; i >= 0; i--) {
    const doneTick = p.doneTick[i] ?? 0;
    if (world.tick < doneTick) {
      workNoise(world, ctx, i, doneTick - world.tick);
      continue;
    }
    const station = ctx.content.stations[p.stationIds[(p.station[i] ?? 0) - 1] ?? ''];
    const recipe = ctx.content.recipes[p.recipeIds[(p.recipe[i] ?? 0) - 1] ?? ''];
    const origin = p.origin[i] ?? 0;
    removeJob(p, i);
    if (station === undefined || recipe === undefined) continue; // retirado de content: el trabajo se pierde
    const t = processingTables(ctx.content);
    const [x, y] = station.position;
    const item = storageTables(ctx.content).items.get(recipe.output.item)?.order ?? -1;
    const done = ctx.emit({
      type: PROCESS_EVENTS.done,
      actors: [t.stationOrder.indexOf(station.id), t.recipeOrder.indexOf(recipe.id), item, recipe.output.qty],
      cause: origin,
    });
    const near = Math.hypot(world.player.x - x, world.player.y - y) <= ctx.content.farm.reach;
    const tile = y * world.farm.width + x;
    depositOutput(world, ctx, recipe.output.item, recipe.output.qty, tile, done, near);
  }
}

/** Golpe de sierra o martillo del trabajo `i`, cada `noise.everyTicks` contando hacia atrás desde que termina. */
function workNoise(world: World, ctx: TickCtx, i: number, left: number): void {
  const p = world.processing;
  const station = ctx.content.stations[p.stationIds[(p.station[i] ?? 0) - 1] ?? ''];
  const noise = station?.noise;
  if (station === undefined || noise === undefined || left % noise.everyTicks !== 0) return;
  const [x, y] = station.position;
  emitSound(world.fields, ctx.content.fields.sound, x + 0.5, y + 0.5, noise.loudness, p.origin[i] ?? 0);
}
