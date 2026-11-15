import { describe, expect, it } from 'vitest';
import { createRng } from '../core/rng';
import { agentIndex, createAgentTable, NO_AGENT, removeAgent, spawnAgent, type AgentTable } from './agents';

/** Alta/baja aleatoria; devuelve la referencia id → x que debería tener la tabla. */
function churn(t: AgentTable, seed: number, steps: number, ids: number[] = []): Map<number, number> {
  const rng = createRng(seed, new Map()).for('agents');
  const ref = new Map<number, number>();
  for (let s = 0; s < steps; s++) {
    if (t.count > 0 && rng.nextFloat() < 0.45) {
      const live = [...ref.keys()];
      const id = live[rng.nextInt(live.length)] ?? NO_AGENT;
      expect(removeAgent(t, id)).toBe(true);
      ref.delete(id);
    } else {
      const x = s + 0.5;
      const id = spawnAgent(t, s % 4, x, -x);
      if (id === NO_AGENT) {
        expect(t.count).toBe(t.capacity);
        continue;
      }
      expect(ref.has(id)).toBe(false);
      ref.set(id, x);
      ids.push(id);
    }
  }
  return ref;
}

describe('agents', () => {
  it('mantiene cada id apuntando a sus datos cuando se borran filas de en medio', () => {
    const t = createAgentTable(256);
    const ref = churn(t, 7, 10_000);
    expect(t.count).toBe(ref.size);
    for (const [id, x] of ref) {
      const idx = agentIndex(t, id);
      expect(idx).toBeGreaterThanOrEqual(0);
      expect(idx).toBeLessThan(t.count);
      expect(t.x[idx]).toBe(Math.fround(x));
      expect(t.y[idx]).toBe(Math.fround(-x));
      expect(t.indexToId[idx]).toBe(id);
    }
  });

  it('invalida un id borrado aunque su slot se reutilice', () => {
    const t = createAgentTable(4);
    const a = spawnAgent(t, 0, 1, 1);
    expect(removeAgent(t, a)).toBe(true);
    const b = spawnAgent(t, 0, 2, 2);
    expect(b).not.toBe(a);
    expect(agentIndex(t, a)).toBe(-1);
    expect(removeAgent(t, a)).toBe(false);
    expect(agentIndex(t, b)).toBe(0);
  });

  it('devuelve NO_AGENT cuando la tabla está llena y vuelve a admitir tras un borrado', () => {
    const t = createAgentTable(3);
    const ids = [spawnAgent(t, 0, 0, 0), spawnAgent(t, 0, 0, 0), spawnAgent(t, 0, 0, 0)];
    expect(spawnAgent(t, 0, 0, 0)).toBe(NO_AGENT);
    removeAgent(t, ids[1] ?? NO_AGENT);
    expect(spawnAgent(t, 0, 0, 0)).not.toBe(NO_AGENT);
    expect(t.count).toBe(3);
  });

  it('mueve la última fila al hueco y limpia los campos del agente nuevo', () => {
    const t = createAgentTable(8);
    const a = spawnAgent(t, 1, 1, 1);
    spawnAgent(t, 2, 2, 2);
    const c = spawnAgent(t, 3, 3, 3);
    t.state[2] = 9;
    t.memT[2] = 42;
    removeAgent(t, a);
    expect(agentIndex(t, c)).toBe(0);
    expect([t.kind[0], t.state[0], t.memT[0]]).toEqual([3, 9, 42]);
    spawnAgent(t, 5, 5, 5);
    expect([t.kind[2], t.state[2], t.memT[2], t.x[2]]).toEqual([5, 0, 0, 5]);
  });

  it('rechaza ids negativos o de slots fuera de la tabla', () => {
    const t = createAgentTable(2);
    expect(agentIndex(t, NO_AGENT)).toBe(-1);
    expect(agentIndex(t, 5)).toBe(-1);
    expect(() => createAgentTable(0)).toThrow(RangeError);
  });

  it('da la misma secuencia de ids cuando el seed coincide', () => {
    const run = (seed: number): number[] => {
      const ids: number[] = [];
      churn(createAgentTable(64), seed, 2_000, ids);
      return ids;
    };
    expect(run(7)).toEqual(run(7));
    expect(run(7)).not.toEqual(run(8));
  });
});
