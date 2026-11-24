// Mueve al jugador según su intención saneada y la velocidad de content, o con el impulso de un esquive.
// Agarrado no se mueve; con la pierna herida cojea (grab.ts). Toca: fields (chapoteo al entrar en un charco
// de farm, que oyen los zombies), sites (no se atraviesan sus muros, muñones ni muebles) y trees (ni los troncos en
// pie; los arbustos, sí).
import type { TickCtx } from '../tick';
import { SOLID_ALL, treeLayers } from '../world/trees';
import type { World } from '../world/world';
import { isGrabbed } from './grab';
import { splashAt } from './puddles';

/** Lo que queda del borde al pegarse a algo sólido por la derecha o por abajo: sigue en su casilla. */
const EDGE = 1 / 1024;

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
  // Contra un muro se resbala: cada eje se prueba por separado y el que choca llega hasta el borde de su casilla
  // (un paso es casi media casilla: sin eso se quedaría a 6 px del tronco sin tocarlo). Si se alzó un muro donde
  // estaba, ese muro no lo retiene: puede salir por cualquier lado.
  const solid = treeLayers(world.trees, ctx.content).solid;
  const width = world.trees.width;
  const nx = p.x + stepX;
  const bx = Math.floor(nx);
  if (!blocks(solid, width, bx, fromY, fromX, fromY)) p.x = nx;
  else if (bx === fromX + 1) p.x = bx - EDGE;
  else if (bx === fromX - 1) p.x = fromX;
  const ny = p.y + stepY;
  const cx = Math.floor(p.x);
  const by = Math.floor(ny);
  if (!blocks(solid, width, cx, by, fromX, fromY)) p.y = ny;
  else if (cx === fromX && by === fromY + 1) p.y = by - EDGE;
  else if (cx === fromX && by === fromY - 1) p.y = fromY;
  const tx = Math.floor(p.x);
  const ty = Math.floor(p.y);
  if (tx !== fromX || ty !== fromY) splashAt(world, ctx, tx, ty);
}

/**
 * true si (tx, ty) choca con el jugador (`SOLID_ALL`; la puerta cerrada no, la abre) y no es el tile (fx, fy) donde
 * ya está. Fuera del mapa no hay nada sólido.
 */
function blocks(solid: Uint8Array, width: number, tx: number, ty: number, fx: number, fy: number): boolean {
  if ((tx === fx && ty === fy) || tx < 0 || ty < 0 || tx >= width) return false;
  return solid[ty * width + tx] === SOLID_ALL;
}
