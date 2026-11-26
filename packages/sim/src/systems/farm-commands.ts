// Comandos de la granja (till, plant, water, harvest): validan alcance, estado y estación, y emiten.
import { calendarAt, createCalendar } from '../core/calendar';
import type { Command } from '../core/commands';
import type { TickCtx } from '../tick';
import { cropSlot, TILLED } from '../world/farm';
import { nodeAt } from '../world/mycelium';
import type { World } from '../world/world';
import { FARM_EVENTS } from './farm';
import { farmTables, tillableAt } from './farm-tables';
import { depositOutput } from './storage-ops';
import { treeLayers } from '../world/trees';

/** Motivo de `farm.rejected` (actors[0]); la UI lo traducirá a un aviso. */
export const REJECT = {
  outOfBounds: 0,
  outOfReach: 1,
  notTillable: 2,
  alreadyTilled: 3,
  notTilled: 4,
  occupied: 5,
  unknownCrop: 6,
  outOfSeason: 7,
  notReady: 8,
  node: 9,
} as const;

type FarmCommand = Extract<Command, { type: 'till' | 'plant' | 'water' | 'harvest' }>;

const cal = createCalendar();

export function applyFarmCommand(world: World, ctx: TickCtx, cmd: FarmCommand): void {
  const f = world.farm;
  const reject = (reason: number, i = -1): void => {
    ctx.emit({ type: FARM_EVENTS.rejected, actors: [reason, i], cause: null });
  };
  if (!Number.isInteger(cmd.x) || !Number.isInteger(cmd.y) || cmd.x < 0 || cmd.y < 0) return reject(REJECT.outOfBounds);
  if (cmd.x >= f.width || cmd.y >= f.height) return reject(REJECT.outOfBounds);
  const i = cmd.y * f.width + cmd.x;
  const p = world.player;
  if (Math.hypot(p.x - cmd.x - 0.5, p.y - cmd.y - 0.5) > ctx.content.farm.reach) return reject(REJECT.outOfReach, i);
  const t = farmTables(ctx.content);

  switch (cmd.type) {
    case 'till':
      if (!tillableAt(t, treeLayers(world.trees, ctx.content).cleared, i)) return reject(REJECT.notTillable, i);
      if (nodeAt(world.mycelium, i) >= 0) return reject(REJECT.node, i);
      if (f.tilled[i] === TILLED.yes) return reject(REJECT.alreadyTilled, i);
      // actors[1] = 1 si se enterraron los restos de un cultivo marchito.
      ctx.emit({ type: FARM_EVENTS.tilled, actors: [i, f.tilled[i] === TILLED.withered ? 1 : 0], cause: null });
      f.tilled[i] = TILLED.yes;
      return;
    case 'water': {
      if (f.tilled[i] !== 1) return reject(REJECT.notTilled, i);
      f.moisture[i] = Math.min(1, (f.moisture[i] ?? 0) + ctx.content.farm.waterAmount);
      const slot = f.crop[i] ?? 0;
      ctx.emit({ type: FARM_EVENTS.watered, actors: [i], cause: slot === 0 ? null : (f.plantEvent[i] ?? null) });
      return;
    }
    case 'plant': {
      if (f.tilled[i] !== 1) return reject(REJECT.notTilled, i);
      if (f.crop[i] !== 0) return reject(REJECT.occupied, i);
      const crop = t.crops.get(cmd.crop);
      if (crop === undefined) return reject(REJECT.unknownCrop, i);
      calendarAt(world.tick, ctx.content.config, cal);
      if ((crop.seasonMask & (1 << cal.season)) === 0) return reject(REJECT.outOfSeason, i);
      f.crop[i] = cropSlot(f, cmd.crop);
      f.growth[i] = 0;
      f.dryHours[i] = 0;
      f.plantEvent[i] = ctx.emit({ type: FARM_EVENTS.planted, actors: [i, crop.order], cause: null });
      return;
    }
    case 'harvest': {
      const slot = f.crop[i] ?? 0;
      if (slot === 0 || (f.growth[i] ?? 0) < 1) return reject(REJECT.notReady, i);
      const crop = t.crops.get(f.cropIds[slot - 1] ?? '');
      const order = crop?.order ?? -1;
      const qty = crop?.yield ?? 0;
      const fresh = 2 - (f.growth[i] ?? 1); // la frescura que le quedaba en la planta
      const harvest = ctx.emit({
        type: FARM_EVENTS.harvested,
        actors: [i, order, qty],
        cause: f.plantEvent[i] ?? null,
      });
      f.crop[i] = 0;
      f.growth[i] = 0;
      if (crop !== undefined) depositOutput(world, ctx, crop.item, qty, i, harvest, true, fresh);
      return;
    }
  }
}
