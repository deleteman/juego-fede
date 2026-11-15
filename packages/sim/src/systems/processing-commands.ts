// Comando process: consume las entradas de la mochila y pone la estación a trabajar.
import { ticksPerHour } from '../core/calendar';
import type { Command } from '../core/commands';
import type { TickCtx } from '../tick';
import { MAX_JOBS } from '../world/processing';
import { NO_TILE, slotOf, unitsOf } from '../world/storage';
import type { World } from '../world/world';
import { PROCESS_EVENTS } from './processing';
import { processingTables } from './processing-tables';
import { takeUnits } from './storage-ops';
import { storageTables } from './storage-tables';

/** Motivo de `process.rejected` (actors[0]). */
export const PROCESS_REJECT = {
  unknownStation: 0,
  unknownRecipe: 1,
  wrongStation: 2,
  outOfReach: 3,
  busy: 4,
  missingInputs: 5,
} as const;

type ProcessCommand = Extract<Command, { type: 'process' }>;

export function applyProcess(world: World, ctx: TickCtx, cmd: ProcessCommand): void {
  const reject = (reason: number): void => {
    ctx.emit({ type: PROCESS_EVENTS.rejected, actors: [reason], cause: null });
  };
  const station = ctx.content.stations[cmd.station];
  if (station === undefined) return reject(PROCESS_REJECT.unknownStation);
  const recipe = ctx.content.recipes[cmd.recipe];
  if (recipe === undefined) return reject(PROCESS_REJECT.unknownRecipe);
  if (recipe.station !== station.id) return reject(PROCESS_REJECT.wrongStation);
  const [x, y] = station.position;
  if (Math.hypot(world.player.x - x, world.player.y - y) > ctx.content.farm.reach) {
    return reject(PROCESS_REJECT.outOfReach);
  }
  const p = world.processing;
  const stationSlot = slotOf(p.stationIds, station.id);
  for (let i = 0; i < p.count; i++) if (p.station[i] === stationSlot) return reject(PROCESS_REJECT.busy);
  if (p.count >= MAX_JOBS) return reject(PROCESS_REJECT.busy);

  const backpack = storageTables(ctx.content).carried;
  for (const input of recipe.inputs) {
    if (unitsOf(world.storage, input.item, backpack, NO_TILE) < input.qty) return reject(PROCESS_REJECT.missingInputs);
  }
  for (const input of recipe.inputs) takeUnits(world.storage, input.item, backpack, NO_TILE, input.qty);

  const t = processingTables(ctx.content);
  const i = p.count++;
  p.station[i] = stationSlot;
  p.recipe[i] = slotOf(p.recipeIds, recipe.id);
  p.doneTick[i] = world.tick + recipe.hours * ticksPerHour(ctx.content.config.ticksPerDay);
  p.origin[i] = ctx.emit({
    type: PROCESS_EVENTS.started,
    actors: [t.stationOrder.indexOf(station.id), t.recipeOrder.indexOf(recipe.id)],
    cause: null,
  });
}
