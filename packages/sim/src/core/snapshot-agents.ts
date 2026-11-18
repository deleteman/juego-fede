// Bloque de agentes del snapshot (v4): las filas vivas de los zombies, hasta MAX_AGENT_VIEWS.
// Por agente: x f32 · y f32 · state u8 · kind u8 · flags u8 (v11, AGENT_FLAG). Sin ids: el render dibuja posiciones, no sigue identidades
// (la interpolación por agente y los pools llegan con el render de agentes).
import type { World } from '../world/world';

/** Agentes que caben en el snapshot; los que sobran no se dibujan. */
export const MAX_AGENT_VIEWS = 512;
const AGENT_ENTRY = 11;

/** Bits de `AgentView.flags`. */
export const AGENT_FLAG = { burning: 1 << 0 } as const;
export const AGENTS_BYTES = 2 + MAX_AGENT_VIEWS * AGENT_ENTRY;

export type AgentView = {
  count: number;
  readonly x: Float32Array;
  readonly y: Float32Array;
  /** Estado de la máquina (ZSTATE). */
  readonly state: Uint8Array;
  /** Tipo de zombie (ZKIND). */
  readonly kind: Uint8Array;
  /** Bits de AGENT_FLAG. */
  readonly flags: Uint8Array;
};

export function createAgentView(): AgentView {
  return {
    count: 0,
    x: new Float32Array(MAX_AGENT_VIEWS),
    y: new Float32Array(MAX_AGENT_VIEWS),
    state: new Uint8Array(MAX_AGENT_VIEWS),
    kind: new Uint8Array(MAX_AGENT_VIEWS),
    flags: new Uint8Array(MAX_AGENT_VIEWS),
  };
}

export function copyAgentView(from: AgentView, to: AgentView): void {
  to.count = from.count;
  to.x.set(from.x);
  to.y.set(from.y);
  to.state.set(from.state);
  to.kind.set(from.kind);
  to.flags.set(from.flags);
}

export function writeAgents(view: DataView, start: number, world: World): void {
  const t = world.zombies.agents;
  const n = Math.min(t.count, MAX_AGENT_VIEWS);
  view.setUint16(start, n, true);
  for (let i = 0, o = start + 2; i < n; i++, o += AGENT_ENTRY) {
    view.setFloat32(o, t.x[i] ?? 0, true);
    view.setFloat32(o + 4, t.y[i] ?? 0, true);
    view.setUint8(o + 8, t.state[i] ?? 0);
    view.setUint8(o + 9, t.kind[i] ?? 0);
    view.setUint8(o + 10, (t.burn[i] ?? 0) > 0 ? AGENT_FLAG.burning : 0);
  }
}

export function readAgents(view: DataView, start: number, out: AgentView): void {
  const n = Math.min(view.getUint16(start, true), MAX_AGENT_VIEWS);
  out.count = n;
  for (let i = 0, o = start + 2; i < n; i++, o += AGENT_ENTRY) {
    out.x[i] = view.getFloat32(o, true);
    out.y[i] = view.getFloat32(o + 4, true);
    out.state[i] = view.getUint8(o + 8);
    out.kind[i] = view.getUint8(o + 9);
    out.flags[i] = view.getUint8(o + 10);
  }
}
