// Presupuesto en docs/PERF-BUDGETS.md (fila "Snapshot"); lo compara `pnpm bench:check`.
import { test } from 'vitest';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { snapshotBytes, writeSnapshot } from './snapshot';

const world = worldWith({ seed: 7, tick: 1234, player: { x: 3.5, y: -2.25 } });
const out = new ArrayBuffer(snapshotBytes(world.farm.width, world.farm.height));

test('snapshot', async ({ bench }) => {
  await bench('writeSnapshot (64×64)', () => {
    writeSnapshot(world, TEST_CONTENT, out);
  }).run();
});
