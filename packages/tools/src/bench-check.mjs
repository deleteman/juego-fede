#!/usr/bin/env node
// Provisional (tarea 0.1): mientras no haya *.bench.ts no hay nada que comparar.
// La versión real (presupuestos de docs/PERF-BUDGETS.md, baseline en .bench/) llega en la tarea 0.6.
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../../..');
const skip = new Set(['node_modules', 'dist', '.git', '.bench']);

function findBenches(dir) {
  const found = [];
  if (!existsSync(dir)) return found;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...findBenches(full));
    else if (entry.name.endsWith('.bench.ts')) found.push(path.relative(root, full));
  }
  return found;
}

const benches = [...findBenches(path.join(root, 'packages')), ...findBenches(path.join(root, 'tests'))];
if (benches.length === 0) {
  console.log('bench-check: sin benchmarks todavía');
  process.exit(0);
}
console.error(
  `bench-check: hay ${benches.length} benchmarks pero la comparación con presupuestos no existe aún (tarea 0.6).`,
);
process.exit(1);
