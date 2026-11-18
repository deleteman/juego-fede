// Ayudas del sistema de zombies: gradientes de campo, siembra de la población inicial. Sin asignaciones en el tick.
import type { TickCtx } from '../tick';
import { spawnAgent, type AgentTable } from '../world/agents';
import type { Fields } from '../world/fields';
import { NO_EVENT, type World } from '../world/world';
import { ZKIND, type Zombies } from '../world/zombies';
import { treeLayers } from '../world/trees';

/**
 * Celda de las 3×3 alrededor de la fila `i` de `t` con más valor en `field`. La propia gana los empates.
 * Escribe en out[0], out[1] el centro de esa celda en tiles y en out[2] (mejor − propia).
 * Recibe la fila y no (x, y), y no devuelve un double: así no encaja números en cada llamada.
 */
export function gradientStep(field: Float32Array, f: Fields, t: AgentTable, i: number, out: Float64Array): void {
  const x = t.x[i] ?? 0;
  const y = t.y[i] ?? 0;
  const cx = Math.min(f.cellsW - 1, Math.max(0, Math.floor(x / f.cellTiles)));
  const cy = Math.min(f.cellsH - 1, Math.max(0, Math.floor(y / f.cellTiles)));
  const own = field[cy * f.cellsW + cx] ?? 0;
  let best = own;
  let bx = cx;
  let by = cy;
  for (let dy = -1; dy <= 1; dy++) {
    const ny = cy + dy;
    if (ny < 0 || ny >= f.cellsH) continue;
    for (let dx = -1; dx <= 1; dx++) {
      const nx = cx + dx;
      if (nx < 0 || nx >= f.cellsW || (dx === 0 && dy === 0)) continue;
      const v = field[ny * f.cellsW + nx] ?? 0;
      if (v > best) {
        best = v;
        bx = nx;
        by = ny;
      }
    }
  }
  out[0] = (bx + 0.5) * f.cellTiles;
  out[1] = (by + 0.5) * f.cellTiles;
  out[2] = best - own;
}

/** Intentos por errante de encontrar un tile libre lejos del jugador; si fallan todos, no aparece. */
const SPAWN_TRIES = 16;

/**
 * Población inicial: `spawn.count` errantes y luego `spawn.gritones` gritones, en tiles sin muro a
 * `minDistanceTiles` o más del jugador. Los gritones salen después: añadirlos no mueve a los errantes.
 */
export function seedZombies(world: World, ctx: TickCtx, spawnedType: string): void {
  world.zombies.seeded = 1;
  const { count, gritones } = ctx.content.zombies.spawn;
  if (count + gritones === 0) return;
  const errantes = scatter(world, ctx, ZKIND.errante, count);
  const made = scatter(world, ctx, ZKIND.griton, gritones);
  ctx.emit({ type: spawnedType, actors: [errantes, made], cause: null });
}

function scatter(world: World, ctx: TickCtx, kind: number, count: number): number {
  const rng = ctx.rng.for('zombies.spawn');
  const { width, height, blocked } = treeLayers(world.trees, ctx.content);
  const p = world.player;
  const min = ctx.content.zombies.spawn.minDistanceTiles;
  const min2 = min * min;
  let made = 0;
  for (let n = 0; n < count; n++) {
    for (let k = 0; k < SPAWN_TRIES; k++) {
      const x = rng.nextInt(width);
      const y = rng.nextInt(height);
      if ((blocked[y * width + x] ?? 0) === 1) continue;
      if ((x - p.x) * (x - p.x) + (y - p.y) * (y - p.y) < min2) continue;
      if (spawnAgent(world.zombies.agents, kind, x, y) >= 0) made++;
      break;
    }
  }
  return made;
}

/** Da de alta un errante en (x, y). false si la tabla está llena. */
export function spawnErrante(z: Zombies, x: number, y: number): boolean {
  return spawnAgent(z.agents, ZKIND.errante, x, y) >= 0;
}

/** Causa de un pulso para un evento: null si el pulso no tenía. */
export function pulseCause(f: Fields, row: number): number | null {
  const c = f.soundCause[row] ?? NO_EVENT;
  return c === NO_EVENT ? null : c;
}
