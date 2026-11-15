import { describe, expect, it } from 'vitest';
import { createAgentTable, spawnAgent, type AgentTable } from '../world/agents';
import { createRng } from './rng';
import { createSpatialHash, queryRadius, rebuildSpatialHash } from './spatial-hash';

const W = 64;
const H = 64;

function scatter(n: number, seed: number): AgentTable {
  const t = createAgentTable(n);
  const rng = createRng(seed, new Map()).for('agents');
  for (let i = 0; i < n; i++) spawnAgent(t, 0, rng.nextFloat() * W, rng.nextFloat() * H);
  return t;
}

function bruteForce(t: AgentTable, x: number, y: number, r: number, exclude = -1): number[] {
  const res: number[] = [];
  for (let i = 0; i < t.count; i++) {
    if (i === exclude) continue;
    const dx = (t.x[i] ?? 0) - x;
    const dy = (t.y[i] ?? 0) - y;
    if (dx * dx + dy * dy <= r * r) res.push(i);
  }
  return res;
}

function query(h: ReturnType<typeof createSpatialHash>, t: AgentTable, x: number, y: number, r: number, ex = -1) {
  const out = new Int32Array(t.capacity);
  return Array.from(out.subarray(0, queryRadius(h, t, x, y, r, out, ex)));
}

describe('spatial-hash', () => {
  it('encuentra los mismos vecinos que la fuerza bruta cuando hay 1.000 agentes', () => {
    const t = scatter(1000, 7);
    const h = createSpatialHash(W, H, 4, t.capacity);
    rebuildSpatialHash(h, t);
    const rng = createRng(3, new Map()).for('q');
    for (let q = 0; q < 200; q++) {
      const x = rng.nextFloat() * W;
      const y = rng.nextFloat() * H;
      const r = rng.nextFloat() * 10;
      const got = query(h, t, x, y, r).sort((a, b) => a - b);
      expect(got).toEqual(bruteForce(t, x, y, r));
    }
  });

  it('cubre los bordes y los agentes fuera del mapa', () => {
    const t = createAgentTable(4);
    spawnAgent(t, 0, 0, 0);
    spawnAgent(t, 0, W, H);
    spawnAgent(t, 0, -3, 2);
    spawnAgent(t, 0, W + 5, H + 5);
    const h = createSpatialHash(W, H, 4, t.capacity);
    rebuildSpatialHash(h, t);
    expect(query(h, t, 0, 0, 4).sort()).toEqual([0, 2]);
    expect(query(h, t, W, H, 8).sort()).toEqual([1, 3]);
  });

  it('devuelve solo los agentes en el mismo punto cuando el radio es 0, salvo el excluido', () => {
    const t = createAgentTable(3);
    spawnAgent(t, 0, 10, 10);
    spawnAgent(t, 0, 10, 10);
    spawnAgent(t, 0, 10.1, 10);
    const h = createSpatialHash(W, H, 4, t.capacity);
    rebuildSpatialHash(h, t);
    expect(query(h, t, 10, 10, 0)).toEqual([0, 1]);
    expect(query(h, t, 10, 10, 0, 0)).toEqual([1]);
  });

  it('se queda con los primeros cuando `out` es más corto que los vecinos', () => {
    const t = scatter(500, 9);
    const h = createSpatialHash(W, H, 4, t.capacity);
    rebuildSpatialHash(h, t);
    const out = new Int32Array(5);
    expect(queryRadius(h, t, 32, 32, 20, out)).toBe(5);
    expect(Array.from(out)).toEqual(query(h, t, 32, 32, 20).slice(0, 5));
  });

  it('da el mismo orden de vecinos cuando el seed coincide', () => {
    const run = (seed: number): number[] => {
      const t = scatter(1000, seed);
      const h = createSpatialHash(W, H, 4, t.capacity);
      rebuildSpatialHash(h, t);
      return query(h, t, 20, 40, 9);
    };
    expect(run(11)).toEqual(run(11));
  });
});
