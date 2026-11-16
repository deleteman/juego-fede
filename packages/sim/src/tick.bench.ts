// Presupuesto en docs/PERF-BUDGETS.md (fila "Tick de sim"); lo compara `pnpm bench:check`.
import { test } from 'vitest';
import { applyCommand } from './world/world';
import { createCtx, tick } from './tick';
import { TEST_CONTENT, worldWith } from '../tests/builders';

// 300 errantes del presupuesto, sembrados por el propio sistema en el primer tick.
const content = {
  ...TEST_CONTENT,
  zombies: { ...TEST_CONTENT.zombies, spawn: { count: 300, minDistanceTiles: 8, gritones: 6 } },
};
const world = worldWith({ seed: 7 });
const ctx = createCtx(world, content);
applyCommand(world, { type: 'setMoveIntent', dx: 0.6, dy: 0.8 });

test('tick', async ({ bench }) => {
  await bench('tick completo (SYSTEMS)', () => {
    tick(world, ctx);
  }).run();
});
