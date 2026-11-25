// Mueve al jugador según su intención saneada y la velocidad de content, o con el impulso de un esquive.
// Agarrado no se mueve; con la pierna herida cojea (grab.ts). Toca: fields (chapoteo al entrar en un charco
// de farm, que oyen los zombies), sites (no se atraviesan sus muros, muñones ni muebles) y trees (ni los troncos en
// pie; los arbustos, sí). Choca con la huella de cada cosa (TreeLayers.box), no con la casilla entera: sus pies son
// un segmento de 2·footHalfWidth a la altura de y. Todo el choque va en enteros de 1/16 de tile (SUB): pasar
// doubles a una función por tick los encaja.
import type { TickCtx } from '../tick';
import { SOLID_ALL, solidAtSub, SUB, treeLayers } from '../world/trees';
import type { World } from '../world/world';
import { isGrabbed } from './grab';
import { splashAt } from './puddles';

/** Margen al pegarse a una huella: el redondeo a 1/16 nunca deja el pie dentro (lo dejaría atravesarla). */
const EDGE = 1 / 1024;

export function updateMovement(world: World, ctx: TickCtx): void {
  const p = world.player;
  if (isGrabbed(p)) return;
  const c = ctx.content.config;
  const speed = c.playerSpeed * (p.wound === 1 ? ctx.content.body.wound.limpSpeed : 1);
  const hw = Math.round(c.footHalfWidth * SUB) | 0;
  const fromX = Math.floor(p.x);
  const fromY = Math.floor(p.y);
  const dodging = world.tick < p.dodgeUntil;
  // Esquivando: el impulso manda sobre el joystick (combat-dodge.ts).
  const stepX = dodging ? p.dodgeX : p.intentX * speed;
  const stepY = dodging ? p.dodgeY : p.intentY * speed;
  const l = treeLayers(world.trees, ctx.content);
  const sx = Math.floor(p.x * SUB) | 0;
  const sy = Math.floor(p.y * SUB) | 0;
  // Si algo se alzó donde estaba, no lo retiene: puede salir por cualquier lado.
  const free = solidAtSub(l, sx - hw, sy) !== SOLID_ALL && solidAtSub(l, sx + hw, sy) !== SOLID_ALL;
  // Contra algo sólido se resbala: cada eje por separado, píxel a píxel (un paso de 0,4 tiles saltaría una huella
  // de 6 px), y el que choca se queda con el pie pegado al borde de la huella.
  const nx = p.x + stepX;
  const tx = Math.floor(nx * SUB) | 0;
  let stopX = -1;
  if (free && tx !== sx) {
    const dir = tx > sx ? 1 : -1;
    for (let s = sx + dir; stopX < 0; s += dir) {
      if (solidAtSub(l, s + dir * hw, sy) === SOLID_ALL) stopX = s - dir; // el último píxel libre
      if (s === tx) break;
    }
  }
  if (stopX < 0) p.x = nx;
  else p.x = stopX > sx ? (stopX + 1) / SUB - EDGE : stopX / SUB + EDGE;
  const sx2 = Math.floor(p.x * SUB) | 0;
  const ny = p.y + stepY;
  const ty = Math.floor(ny * SUB) | 0;
  let stopY = -1;
  if (free && ty !== sy) {
    const dir = ty > sy ? 1 : -1;
    for (let s = sy + dir; stopY < 0; s += dir) {
      if (solidAtSub(l, sx2 - hw, s) === SOLID_ALL || solidAtSub(l, sx2 + hw, s) === SOLID_ALL) stopY = s - dir;
      if (s === ty) break;
    }
  }
  if (stopY < 0) p.y = ny;
  else p.y = stopY > sy ? (stopY + 1) / SUB - EDGE : stopY / SUB + EDGE;
  const ftx = Math.floor(p.x);
  const fty = Math.floor(p.y);
  if (ftx !== fromX || fty !== fromY) splashAt(world, ctx, ftx, fty);
}
