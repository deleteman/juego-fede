// Cómo se ve cada agente según el snapshot, sin Phaser: postura, tinte del cuerpo, llamas, cabeza del gritón y posición
// interpolada entre los dos últimos snapshots. Solo lectura: ninguna regla de juego.
import { AGENT_FLAG, type AgentView, ZKIND, ZSTATE } from '@barbecho/sim';

/** Color por estado: gris al derivar, ocre al investigar o seguir al rebaño, rojo al perseguir, apagado aturdido o derribado. */
const STATE_COLOR: Readonly<Record<number, number>> = {
  [ZSTATE.drift]: 0x7d8a6e,
  [ZSTATE.investigate]: 0xc9a14a,
  [ZSTATE.herd]: 0xa88a4a,
  [ZSTATE.chase]: 0xb8483a,
  [ZSTATE.stunned]: 0x9a9c84,
  [ZSTATE.down]: 0x646b58,
};
const UNKNOWN = 0xffffff;
/** En llamas, sea cual sea su estado: el cuerpo se lee anaranjado bajo la llama. */
const BURNING = 0xe8884a;
/**
 * Más de esto entre dos snapshots no es un paso: la fila es otro zombie (swap-remove en la sim, el snapshot no
 * lleva ids) y se coloca sin interpolar. El más rápido anda 0,07 tiles por tick.
 */
const SNAP_TILES = 0.5;

export type AgentLook = {
  down: boolean;
  tint: number;
  griton: boolean;
  stunned: boolean;
  burning: boolean;
  x: number;
  y: number;
};

export function createAgentLook(): AgentLook {
  return { down: false, tint: UNKNOWN, griton: false, stunned: false, burning: false, x: 0, y: 0 };
}

/** Escribe en `out` la fila `i` de `curr`, interpolada desde `prev` con `t` en [0, 1]. Sin reservar. */
export function agentLook(prev: AgentView, curr: AgentView, i: number, t: number, out: AgentLook): AgentLook {
  const state = curr.state[i] ?? 0;
  out.down = state === ZSTATE.down;
  out.stunned = state === ZSTATE.stunned;
  out.burning = ((curr.flags[i] ?? 0) & AGENT_FLAG.burning) !== 0;
  out.tint = out.burning ? BURNING : (STATE_COLOR[state] ?? UNKNOWN);
  out.griton = curr.kind[i] === ZKIND.griton;
  const cx = curr.x[i] ?? 0;
  const cy = curr.y[i] ?? 0;
  const px = i < prev.count ? (prev.x[i] ?? cx) : cx;
  const py = i < prev.count ? (prev.y[i] ?? cy) : cy;
  const far = Math.abs(cx - px) > SNAP_TILES || Math.abs(cy - py) > SNAP_TILES;
  out.x = far ? cx : px + (cx - px) * t;
  out.y = far ? cy : py + (cy - py) * t;
  return out;
}
