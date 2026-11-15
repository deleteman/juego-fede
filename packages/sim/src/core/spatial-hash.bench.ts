// Presupuesto en docs/PERF-BUDGETS.md (fila "spatial hash"); lo compara `pnpm bench:check`.
// 1.000 agentes en 64×64 tiles, celda de 4: rebuild + una consulta de radio 3 por agente.
import { test } from 'vitest';
import { createAgentTable, spawnAgent } from '../world/agents';
import { createRng } from './rng';
import { createSpatialHash, queryRadius, rebuildSpatialHash } from './spatial-hash';

const N = 1000;
const t = createAgentTable(N);
const rng = createRng(7, new Map()).for('agents');
for (let i = 0; i < N; i++) spawnAgent(t, 0, rng.nextFloat() * 64, rng.nextFloat() * 64);
const h = createSpatialHash(64, 64, 4, N);
const out = new Int32Array(64);
let sink = 0;

test('spatial-hash', async ({ bench }) => {
  await bench('spatial hash (1.000: rebuild + 1.000 consultas r=3)', () => {
    rebuildSpatialHash(h, t);
    for (let i = 0; i < t.count; i++) sink += queryRadius(h, t, t.x[i] ?? 0, t.y[i] ?? 0, 3, out, i);
  }).run();
  if (sink < 0) throw new Error('inalcanzable');
});
