// Gestos de combate sin Phaser: swipe para esquivar y arrastre desde el botón para apuntar. Se testean solos.
import type { Vec } from './stick';

/** Ajustes táctiles (no son balance de juego), en píxeles de pantalla base y ms. */
export const SWIPE_MIN_PX = 24;
export const SWIPE_MAX_MS = 250;
/** Arrastre mínimo desde el botón para pasar de pulsar a apuntar. */
export const AIM_START_PX = 10;
/** Píxeles de arrastre por tile de distancia al apuntar. */
export const AIM_PX_PER_TILE = 6;
/** Distancia mínima del tiro, en tiles: más cerca, el tiro se queda en los pies. */
export const AIM_MIN_TILES = 1;

/**
 * Dirección unitaria del swipe en `out` si el trazo de (x0, y0) a (x1, y1) en `ms` es un swipe:
 * largo y rápido. Devuelve false (y no toca `out`) si es un toque, un arrastre lento o se quedó corto.
 */
export function swipeDir(x0: number, y0: number, x1: number, y1: number, ms: number, out: Vec): boolean {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < SWIPE_MIN_PX || ms > SWIPE_MAX_MS) return false;
  out.x = dx / len;
  out.y = dy / len;
  return true;
}

/**
 * Punto de impacto en tiles, en `out`, para un arrastre de (dx, dy) píxeles desde el botón con el jugador en
 * (px, py): misma dirección que el arrastre y distancia proporcional, entre AIM_MIN_TILES y `reach`.
 * Devuelve false si el arrastre aún no llega a AIM_START_PX (es una pulsación, no un apuntado).
 */
export function aimPoint(px: number, py: number, dx: number, dy: number, reach: number, out: Vec): boolean {
  const len = Math.hypot(dx, dy);
  if (len < AIM_START_PX) return false;
  const tiles = Math.max(AIM_MIN_TILES, Math.min(reach, (len - AIM_START_PX) / AIM_PX_PER_TILE + AIM_MIN_TILES));
  out.x = px + (dx / len) * tiles;
  out.y = py + (dy / len) * tiles;
  return true;
}
