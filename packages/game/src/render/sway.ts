// Muelle amortiguado del roce (2.7e2e): cuánto se inclina lo pasable (−1 izquierda … 1 derecha) y a qué velocidad.
// Solo números en un Float32Array (pos, vel por hueco): ni objetos ni azar; mismo dt, misma curva.

/** Rigidez (1/s²) y amortiguación (1/s): con estos valores vuelve en ~0,6 s con dos rebotes visibles. */
const STIFFNESS = 90;
const DAMPING = 7;
/** Paso máximo de integración (s): con un frame largo se parte en varios y no explota. */
const MAX_STEP = 1 / 60;
/** Empujón al entrar (1/s, en unidades de inclinación): reacciona en el primer frame, no medio segundo después. */
export const SWAY_KICK = 6;
/** Por debajo de esto, quieto: el hueco se puede soltar. */
const REST = 0.01;

/** Estado de `n` huecos: [pos0, vel0, pos1, vel1, …]. */
export function createSway(n: number): Float32Array {
  return new Float32Array(n * 2);
}

/** Avanza el hueco `k` hacia `target` durante `dt` segundos (Euler semiimplícito). */
export function stepSway(s: Float32Array, k: number, target: number, dt: number): void {
  let pos = s[k * 2] ?? 0;
  let vel = s[k * 2 + 1] ?? 0;
  let left = dt;
  while (left > 0) {
    const h = left < MAX_STEP ? left : MAX_STEP;
    vel += (STIFFNESS * (target - pos) - DAMPING * vel) * h;
    pos += vel * h;
    left -= h;
  }
  s[k * 2] = pos;
  s[k * 2 + 1] = vel;
}

/** Empuja el hueco `k` hacia el lado de `dir` (signo). */
export function kickSway(s: Float32Array, k: number, dir: number): void {
  s[k * 2 + 1] = (s[k * 2 + 1] ?? 0) + Math.sign(dir) * SWAY_KICK;
}

export function swayPos(s: Readonly<Float32Array>, k: number): number {
  return s[k * 2] ?? 0;
}

/** Quieto en su sitio: ni inclinado ni moviéndose. */
export function swayAtRest(s: Readonly<Float32Array>, k: number): boolean {
  return Math.abs(s[k * 2] ?? 0) < REST && Math.abs(s[k * 2 + 1] ?? 0) < REST;
}

export function resetSway(s: Float32Array, k: number): void {
  s[k * 2] = 0;
  s[k * 2 + 1] = 0;
}

/**
 * Hacia dónde se inclina lo que pisa el jugador: el lado al que camina, en proporción a su velocidad (0–1 = de
 * `speed`). Si sube o baja casi en vertical, un lado fijo por casilla (`side`, ±1) a media fuerza. Quieto, nada.
 */
export function leanTarget(vx: number, vy: number, speed: number, side: number): number {
  const v = Math.hypot(vx, vy);
  if (speed <= 0 || v < speed * 0.1) return 0;
  const lx = vx / speed;
  if (Math.abs(lx) >= 0.3) return lx > 1 ? 1 : lx < -1 ? -1 : lx;
  return side * 0.5;
}
