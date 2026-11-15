// Presupuesto en docs/PERF-BUDGETS.md (fila "agents"); lo compara `pnpm bench:check`.
// 1.000 agentes: integrar posiciones de todos, borrar 100 de filas repartidas y dar de alta 100.
import { test } from 'vitest';
import { createRng } from '../core/rng';
import { agentIndex, createAgentTable, removeAgent, spawnAgent } from './agents';

const N = 1000;
const CHURN = 100;
const t = createAgentTable(N);
const rng = createRng(7, new Map()).for('agents');
for (let i = 0; i < N; i++) {
  const id = spawnAgent(t, i % 4, rng.nextFloat() * 64, rng.nextFloat() * 64);
  const idx = agentIndex(t, id);
  t.vx[idx] = (rng.nextFloat() - 0.5) * 0.1;
  t.vy[idx] = (rng.nextFloat() - 0.5) * 0.1;
}
const rows = new Int32Array(CHURN);
for (let k = 0; k < CHURN; k++) rows[k] = rng.nextInt(N - CHURN);

test('agents', async ({ bench }) => {
  await bench('agents (1.000: integrar + 100 bajas + 100 altas)', () => {
    for (let i = 0; i < t.count; i++) {
      t.x[i] = (t.x[i] ?? 0) + (t.vx[i] ?? 0);
      t.y[i] = (t.y[i] ?? 0) + (t.vy[i] ?? 0);
    }
    for (let k = 0; k < CHURN; k++) removeAgent(t, t.indexToId[rows[k] ?? 0] ?? -1);
    for (let k = 0; k < CHURN; k++) spawnAgent(t, k % 4, k * 0.5, k * 0.25);
  }).run();
});
