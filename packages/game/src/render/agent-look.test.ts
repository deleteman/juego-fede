import { AGENT_FLAG, type AgentView, ZKIND, ZSTATE } from '@barbecho/sim';
import { describe, expect, it } from 'vitest';
import { agentLook, createAgentLook } from './agent-look';

function view(rows: readonly [x: number, y: number, state: number, kind: number, flags?: number][]): AgentView {
  return {
    count: rows.length,
    x: Float32Array.from(rows.map((r) => r[0])),
    y: Float32Array.from(rows.map((r) => r[1])),
    state: Uint8Array.from(rows.map((r) => r[2])),
    kind: Uint8Array.from(rows.map((r) => r[3])),
    flags: Uint8Array.from(rows.map((r) => r[4] ?? 0)),
  };
}

describe('agentLook', () => {
  it('interpola un paso entre snapshots', () => {
    const prev = view([[10, 20, ZSTATE.drift, ZKIND.errante]]);
    const curr = view([[10.06, 20, ZSTATE.drift, ZKIND.errante]]);
    const out = agentLook(prev, curr, 0, 0.5, createAgentLook());
    expect(out.x).toBeCloseTo(10.03);
    expect(out.y).toBe(20);
  });

  it('coloca sin interpolar si la fila es otro zombie (salto grande) o es nueva', () => {
    const prev = view([[10, 20, ZSTATE.drift, ZKIND.errante]]);
    const curr = view([
      [40, 5, ZSTATE.drift, ZKIND.errante],
      [3, 4, ZSTATE.chase, ZKIND.errante],
    ]);
    const out = createAgentLook();
    expect(agentLook(prev, curr, 0, 0.2, out).x).toBe(40);
    expect(agentLook(prev, curr, 1, 0.2, out).y).toBe(4);
  });

  it('tiñe por estado y marca derribado, aturdido y gritón', () => {
    const curr = view([
      [0, 0, ZSTATE.chase, ZKIND.errante],
      [0, 0, ZSTATE.down, ZKIND.griton],
      [0, 0, ZSTATE.stunned, ZKIND.errante],
    ]);
    const out = createAgentLook();
    const chase = agentLook(curr, curr, 0, 1, out).tint;
    expect(out.down || out.griton || out.stunned).toBe(false);
    agentLook(curr, curr, 1, 1, out);
    expect(out.down && out.griton).toBe(true);
    expect(out.tint).not.toBe(chase);
    agentLook(curr, curr, 2, 1, out);
    expect(out.stunned && !out.down).toBe(true);
  });

  it('marca en llamas y lo tiñe de fuego cuando el snapshot trae el bit burning', () => {
    const curr = view([
      [0, 0, ZSTATE.chase, ZKIND.errante, AGENT_FLAG.burning],
      [0, 0, ZSTATE.chase, ZKIND.errante],
    ]);
    const out = createAgentLook();
    agentLook(curr, curr, 0, 1, out);
    expect(out.burning).toBe(true);
    const burnt = out.tint;
    agentLook(curr, curr, 1, 1, out);
    expect(out.burning).toBe(false);
    expect(out.tint).not.toBe(burnt);
  });
});
