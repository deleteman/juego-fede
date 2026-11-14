// Matemática del joystick virtual, sin Phaser: se testea sola y la usan teclado y táctil.

export type Vec = { x: number; y: number };

/** Ajustes táctiles (no son balance de juego): radio y zona muerta en píxeles de pantalla base. */
export const STICK_RADIUS = 28;
export const STICK_DEAD_ZONE = 0.18; // fracción del radio
/** Cambio mínimo de dirección que merece un comando nuevo. */
export const INTENT_EPSILON = 0.05;

/**
 * Vector del stick en `out` a partir del origen del toque y la posición actual.
 * Longitud en [0, 1]; dentro de la zona muerta es (0, 0); fuera se reescala para que no salte.
 */
export function stickVector(ox: number, oy: number, px: number, py: number, out: Vec): Vec {
  const dx = (px - ox) / STICK_RADIUS;
  const dy = (py - oy) / STICK_RADIUS;
  const len = Math.hypot(dx, dy);
  if (len <= STICK_DEAD_ZONE) {
    out.x = 0;
    out.y = 0;
    return out;
  }
  const scaled = Math.min((len - STICK_DEAD_ZONE) / (1 - STICK_DEAD_ZONE), 1);
  out.x = (dx / len) * scaled;
  out.y = (dy / len) * scaled;
  return out;
}

/** Vector de teclado (WASD/flechas) normalizado para que la diagonal no sea más rápida. */
export function keysVector(left: boolean, right: boolean, up: boolean, down: boolean, out: Vec): Vec {
  const x = (right ? 1 : 0) - (left ? 1 : 0);
  const y = (down ? 1 : 0) - (up ? 1 : 0);
  const len = Math.hypot(x, y);
  out.x = len > 0 ? x / len : 0;
  out.y = len > 0 ? y / len : 0;
  return out;
}

/** true si la intención cambió lo bastante para enviar un comando. */
export function intentChanged(prev: Vec, next: Vec): boolean {
  const stopped = next.x === 0 && next.y === 0;
  const wasStopped = prev.x === 0 && prev.y === 0;
  if (stopped !== wasStopped) return true;
  return Math.hypot(next.x - prev.x, next.y - prev.y) > INTENT_EPSILON;
}
