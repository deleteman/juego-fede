// Presupuesto en docs/PERF-BUDGETS.md (fila "updateFarm"); lo compara `pnpm bench:check`.
// Peor caso: la pasada horaria sobre las 4.096 celdas con un cultivo en cada tile labrable.
import { CONTENT } from '@barbecho/content';
import { test } from 'vitest';
import { ticksPerHour } from '../core/calendar';
import { createCtx } from '../tick';
import { cropSlot } from '../world/farm';
import { createWorld } from '../world/world';
import { updateFarm } from './farm';
import { farmTables } from './farm-tables';

const world = createWorld(7, CONTENT);
const ctx = createCtx(world, CONTENT);
const t = farmTables(CONTENT);
const slot = cropSlot(world.farm, 'potato');
for (let i = 0; i < world.farm.tilled.length; i++) {
  if (t.tillable[i] !== 1) continue;
  world.farm.tilled[i] = 1;
  world.farm.crop[i] = slot;
  world.farm.moisture[i] = 0.5;
}
const hour = ticksPerHour(CONTENT.config.ticksPerDay);
const noonOfSpring = 12 * hour;

test('farm', async ({ bench }) => {
  await bench('updateFarm (pasada horaria, 64×64, todo sembrado)', () => {
    world.tick = noonOfSpring;
    world.farm.growth.fill(0); // que no termine de crecer y siga el camino caro
    updateFarm(world, ctx);
  }).run();
});
