// Mueve al jugador según su intención saneada y la velocidad de content, o con el impulso de un esquive.
// Agarrado no se mueve; con la pierna herida cojea (grab.ts). Toca: fields (chapoteo al entrar en un charco
// de farm, que oyen los zombies) y sites (no se atraviesan los muros alzados de un solar; los árboles, sí).
import type { TickCtx } from '../tick';
import { BUILT_WALL } from '../world/sites';
import type { World } from '../world/world';
import { isGrabbed } from './grab';
import { splashAt } from './puddles';

export function updateMovement(world: World, ctx: TickCtx): void {
  const p = world.player;
  if (isGrabbed(p)) return;
  const speed = ctx.content.config.playerSpeed * (p.wound === 1 ? ctx.content.body.wound.limpSpeed : 1);
  const fromX = Math.floor(p.x);
  const fromY = Math.floor(p.y);
  const dodging = world.tick < p.dodgeUntil;
  // Esquivando: el impulso manda sobre el joystick (combat-dodge.ts).
  const stepX = dodging ? p.dodgeX : p.intentX * speed;
  const stepY = dodging ? p.dodgeY : p.intentY * speed;
  // Contra un muro se resbala: cada eje se prueba por separado y el que choca no avanza.
  // Si se alzó un muro donde estaba, ese muro no lo retiene: puede salir por cualquier lado.
  const nx = p.x + stepX;
  if (!blocks(world, Math.floor(nx), fromY, fromX, fromY)) p.x = nx;
  const ny = p.y + stepY;
  if (!blocks(world, Math.floor(p.x), Math.floor(ny), fromX, fromY)) p.y = ny;
  const tx = Math.floor(p.x);
  const ty = Math.floor(p.y);
  if (tx !== fromX || ty !== fromY) splashAt(world, ctx, tx, ty);
}

/** true si (tx, ty) es un muro que no es el tile (fx, fy) donde ya está el jugador. */
function blocks(world: World, tx: number, ty: number, fx: number, fy: number): boolean {
  return (tx !== fx || ty !== fy) && wallAt(world, tx, ty);
}

/** true si (tx, ty) es un muro alzado de un solar (`trees.built`); la puerta cerrada no; fuera del mapa no hay muros. */
function wallAt(world: World, tx: number, ty: number): boolean {
  const t = world.trees;
  if (tx < 0 || ty < 0 || tx >= t.width || ty >= t.height) return false;
  return t.built[ty * t.width + tx] === BUILT_WALL;
}
