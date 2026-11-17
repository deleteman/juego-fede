// Qué ondas disparan los pasos en el agua (el jugador o un agente entra en una casilla con charco) y cuántas
// huellas mojadas le quedan al jugador al salir. Puro: se prueba sin Phaser. Solo lee bytes del snapshot; el
// chapoteo que oyen los zombies lo decide la sim (systems/puddles).
import type { SnapshotFrame } from '@barbecho/sim';

export type WaterDiff = {
  /** Tile de cada agente en el snapshot anterior (−1 = no estaba). */
  readonly agentTile: Int32Array;
  agentCount: number;
  playerTile: number;
  /** Dónde acaba de entrar algo en un charco: pares (x, y) en tiles en las primeras 2·`rippleCount` filas. */
  readonly ripples: Float32Array;
  rippleCount: number;
  /** El jugador está en un charco en este snapshot. */
  playerWet: boolean;
};

export function createWaterDiff(maxAgents: number, maxRipples: number): WaterDiff {
  return {
    agentTile: new Int32Array(maxAgents).fill(-1),
    agentCount: 0,
    playerTile: -1,
    ripples: new Float32Array(maxRipples * 2),
    rippleCount: 0,
    playerWet: false,
  };
}

function tileOf(frame: Readonly<SnapshotFrame>, x: number, y: number): number {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= frame.width || ty >= frame.height) return -1;
  return ty * frame.width + tx;
}

function ripple(d: WaterDiff, x: number, y: number): void {
  const at = d.rippleCount * 2;
  if (at + 1 >= d.ripples.length) return;
  d.ripples[at] = x;
  d.ripples[at + 1] = y;
  d.rippleCount++;
}

/** Entra en un charco: cambió de tile (como el chapoteo de la sim) y ya se le había visto antes. */
function entered(frame: Readonly<SnapshotFrame>, was: number, now: number): boolean {
  return was !== -1 && now !== -1 && was !== now && (frame.puddle[now] ?? 0) > 0;
}

/** Compara `frame` con lo último visto y lo guarda para la próxima vez. Sin asignaciones. */
export function diffWater(d: WaterDiff, frame: Readonly<SnapshotFrame>): void {
  d.rippleCount = 0;
  const p = tileOf(frame, frame.playerX, frame.playerY);
  if (entered(frame, d.playerTile, p)) ripple(d, frame.playerX, frame.playerY);
  d.playerTile = p;
  d.playerWet = p !== -1 && (frame.puddle[p] ?? 0) > 0;
  const a = frame.agents;
  const count = Math.min(a.count, d.agentTile.length);
  for (let i = 0; i < count; i++) {
    const x = a.x[i] ?? 0;
    const y = a.y[i] ?? 0;
    const t = tileOf(frame, x, y);
    if (entered(frame, d.agentTile[i] ?? -1, t)) ripple(d, x, y);
    d.agentTile[i] = t;
  }
  // Los que ya no están: el siguiente que ocupe su fila no hereda su tile.
  for (let i = count; i < d.agentCount; i++) d.agentTile[i] = -1;
  d.agentCount = count;
}

/** Huellas mojadas al salir de un charco: cuántas y cada cuántos px de camino. */
export const TRAIL = { steps: 8, stride: 6 } as const;

export type Trail = {
  /** Huellas que quedan por dejar. */
  wet: number;
  /** px recorridos desde la última huella. */
  dist: number;
  lastX: number;
  lastY: number;
  /** Rumbo del último movimiento, para separar los pies a los lados. */
  dirX: number;
  dirY: number;
  /** Pie de la última huella: −1 o 1. */
  side: number;
  started: boolean;
};

export function createTrail(): Trail {
  return { wet: 0, dist: 0, lastX: 0, lastY: 0, dirX: 0, dirY: 1, side: 1, started: false };
}

/** Avanza el rastro hasta (x, y) px. Devuelve 0 si no toca huella; si no, el pie (−1 o 1). */
export function trailStep(t: Trail, x: number, y: number, inPuddle: boolean): number {
  if (!t.started) {
    t.started = true;
    t.lastX = x;
    t.lastY = y;
    return 0;
  }
  const dx = x - t.lastX;
  const dy = y - t.lastY;
  t.lastX = x;
  t.lastY = y;
  if (dx !== 0 || dy !== 0) {
    t.dirX = dx;
    t.dirY = dy;
  }
  t.dist += Math.hypot(dx, dy);
  if (inPuddle) {
    t.wet = TRAIL.steps;
    t.dist = 0;
    return 0;
  }
  if (t.wet === 0 || t.dist < TRAIL.stride) return 0;
  t.dist = 0;
  t.wet--;
  t.side = -t.side;
  return t.side;
}
