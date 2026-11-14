#!/usr/bin/env node
// Corre `vitest bench`, compara cada media con su presupuesto de docs/PERF-BUDGETS.md (× tolerancia)
// y con la última medición guardada en .bench/last.json. `--save-baseline` guarda la medición actual.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../../..');
const benchDir = path.join(root, '.bench');
const runFile = path.join(benchDir, 'run.json');
const lastFile = path.join(benchDir, 'last.json');
const skip = new Set(['node_modules', 'dist', '.git', '.bench']);
const TOLERANCE = process.env.CI ? 2 : 1.5;
/** Empeorar más que esto respecto a la baseline es un aviso (bug prioritario según PERF-BUDGETS). */
const REGRESSION = 0.2;
/** Por debajo de 1 µs el ruido del portátil supera el 20 %: no se avisa de regresiones. */
const NOISE_FLOOR_MS = 0.001;

function findBenches(dir) {
  const found = [];
  if (!existsSync(dir)) return found;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...findBenches(full));
    else if (entry.name.endsWith('.bench.ts')) found.push(full);
  }
  return found;
}

/** Filas de la tabla con un `x.bench.ts` en "Cómo se mide" y un "≤ N ms" en "Portátil". */
function readBudgets() {
  const budgets = new Map();
  const doc = readFileSync(path.join(root, 'docs/PERF-BUDGETS.md'), 'utf8');
  for (const line of doc.split('\n')) {
    const cells = line.split('|').map((c) => c.trim());
    if (cells.length < 5) continue;
    const file = /([\w-]+\.bench\.ts)/.exec(cells.at(-2) ?? '')?.[1];
    const ms = /≤\s*([\d.]+)\s*ms/.exec(cells[2] ?? '')?.[1];
    if (file !== undefined && ms !== undefined) budgets.set(file, { metric: cells[1], ms: Number(ms) });
  }
  return budgets;
}

const benches = [...findBenches(path.join(root, 'packages')), ...findBenches(path.join(root, 'tests'))];
if (benches.length === 0) {
  console.log('bench-check: sin benchmarks todavía');
  process.exit(0);
}

mkdirSync(benchDir, { recursive: true });
const run = spawnSync('pnpm', ['exec', 'vitest', 'bench', '--run', '--reporter=json', `--outputFile=${runFile}`], {
  cwd: root,
  encoding: 'utf8',
});
if (run.status !== 0 || !existsSync(runFile)) {
  console.error('bench-check: vitest bench falló');
  console.error((run.stderr || run.stdout).split('\n').slice(0, 30).join('\n'));
  process.exit(1);
}

const budgets = readBudgets();
const last = existsSync(lastFile) ? JSON.parse(readFileSync(lastFile, 'utf8')) : {};
const report = JSON.parse(readFileSync(runFile, 'utf8'));
const current = {};
const errors = [];
const warnings = [];
const fmt = (ms) => (ms < 0.01 ? `${(ms * 1000).toFixed(2)} µs` : `${ms.toFixed(3)} ms`);

for (const file of report.testResults) {
  const base = path.basename(file.name);
  const budget = budgets.get(base);
  for (const test of file.assertionResults) {
    for (const group of test.benchmarks ?? []) {
      for (const task of group.tasks) {
        const key = `${base} › ${task.name}`;
        const mean = task.latency.mean;
        current[key] = mean;
        let line = `  ${key}: ${fmt(mean)}`;
        if (budget === undefined) {
          errors.push(`${key}: sin presupuesto (añadir una fila con ${base} a docs/PERF-BUDGETS.md)`);
        } else {
          const limit = budget.ms * TOLERANCE;
          line += ` / ${fmt(budget.ms)} (×${TOLERANCE})`;
          if (mean > limit) errors.push(`${key}: ${fmt(mean)} supera ${fmt(limit)} (${budget.metric})`);
        }
        const prev = last[key];
        if (typeof prev === 'number' && prev > 0) {
          const delta = (mean - prev) / prev;
          line += ` · ${delta >= 0 ? '+' : ''}${(delta * 100).toFixed(0)} % vs baseline`;
          if (delta > REGRESSION && mean > NOISE_FLOOR_MS)
            warnings.push(`${key}: ${(delta * 100).toFixed(0)} % más lento que la baseline`);
        }
        console.log(line);
      }
    }
  }
}

for (const w of warnings) console.log(`aviso: ${w}`);
if (process.argv.includes('--save-baseline')) {
  writeFileSync(lastFile, `${JSON.stringify(current, null, 2)}\n`);
  console.log(`bench-check: baseline guardada en .bench/last.json`);
}
if (errors.length > 0) {
  for (const e of errors) console.error(`bench-check: ${e}`);
  process.exit(1);
}
console.log(`bench-check: ok (${Object.keys(current).length} benchmarks dentro de presupuesto)`);
