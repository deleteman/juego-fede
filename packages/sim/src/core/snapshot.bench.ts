// Presupuesto en docs/PERF-BUDGETS.md (fila "Snapshot"); lo compara `pnpm bench:check`.
import { test } from 'vitest';
import { worldWith } from '../../tests/builders';
import { SNAPSHOT_BYTES, writeSnapshot } from './snapshot';

const world = worldWith({ seed: 7, tick: 1234, player: { x: 3.5, y: -2.25 } });
const out = new ArrayBuffer(SNAPSHOT_BYTES);

test('snapshot', async ({ bench }) => {
  await bench('writeSnapshot', () => {
    writeSnapshot(world, out);
  }).run();
});
