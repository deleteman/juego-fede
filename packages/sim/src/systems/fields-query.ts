// Sensores: lo que un agente en (x, y) percibe de cada campo. Sin asignaciones; los usarán los zombies.
import type { Content } from '@barbecho/content';
import { wallsBetween } from '../core/line-of-sight';
import { cellOf, fieldScratch, type Fields } from '../world/fields';
import type { World } from '../world/world';

export function smellAt(f: Fields, x: number, y: number): number {
  return f.smell[cellOf(f, x, y)] ?? 0;
}

export function sporesAt(f: Fields, x: number, y: number): number {
  return f.spores[cellOf(f, x, y)] ?? 0;
}

/**
 * Luz de la celda de (x, y): 0 de día. Vale tras el `updateFields` de este tick.
 * En bucles por agente, mejor leer `fieldScratch(f).light` una vez y usar `cellOf`.
 */
export function lightAt(f: Fields, x: number, y: number): number {
  return fieldScratch(f).light[cellOf(f, x, y)] ?? 0;
}

/** Muros que cuentan como máximo: más allá la atenuación ya es despreciable. */
const MAX_WALLS = 8;

/** Nivel del sonido `i` en (x, y): 0 si el frente aún no llegó o está fuera de su radio. */
export function pulseAt(world: World, content: Content, i: number, x: number, y: number): number {
  const f = world.fields;
  const sound = content.fields.sound;
  const sx = f.soundX[i] ?? 0;
  const sy = f.soundY[i] ?? 0;
  const r = f.soundRadius[i] ?? 0;
  const d = Math.hypot(x - sx, y - sy);
  if (d >= r || d > (f.soundAge[i] ?? 0) * sound.speedTilesPerTick) return 0;
  let level = (f.soundLevel[i] ?? 0) * (1 - d / r);
  const walls = wallsBetween(content.terrain, sx, sy, x, y, MAX_WALLS);
  for (let w = 0; w < walls; w++) level *= sound.wallLoss;
  if (world.weather.precip === 1) level *= sound.rainMask;
  return level;
}

/**
 * Sonido más fuerte que se oye en (x, y) y qué fila lo emitió (−1 si nada).
 * Escribe en `out` para no asignar: out[0] = nivel, out[1] = fila.
 */
export function loudestAt(world: World, content: Content, x: number, y: number, out: Float64Array): Float64Array {
  let best = 0;
  let row = -1;
  for (let i = 0; i < world.fields.soundCount; i++) {
    const level = pulseAt(world, content, i, x, y);
    if (level > best) {
      best = level;
      row = i;
    }
  }
  out[0] = best;
  out[1] = row;
  return out;
}
