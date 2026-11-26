// Choque de un zombie contra lo sólido; fuera de zombies.ts para que el bucle quede pequeño (inlining de V8).
import { solidAtSub, SUB, type TreeLayers } from '../world/trees';

/** Movimiento en curso de un zombie: [x, y, nx, ny, vx, vy, pvx, pvy]; collide lee y deja nx, ny, vx, vy. */
export const MOVE = new Float64Array(8);

/**
 * Sólidos: cada eje por separado, en enteros de 1/16 de tile (`| 0`), contra la huella de cada cosa y no contra la
 * casilla entera; si algo se alzó donde está, no lo retiene. Quien merodea rebota; quien va a algo (investiga o
 * persigue) resbala: el eje que choca pasa su velocidad al otro, hacia donde se movía el tick anterior (si no, hacia
 * donde va; si iba recto, a un lado fijo por agente). Si el resbale también choca (una esquina), guarda el sentido
 * contrario y el tick siguiente prueba el otro lado: así rodea el tronco, el muñón o la casa sin pathfinding.
 */
export function collide(layers: TreeLayers, i: number, wander: boolean, width: number, height: number): void {
  const x = MOVE[0] ?? 0;
  const y = MOVE[1] ?? 0;
  let nx = MOVE[2] ?? 0;
  let ny = MOVE[3] ?? 0;
  let vx = MOVE[4] ?? 0;
  let vy = MOVE[5] ?? 0;
  const pvx = MOVE[6] ?? 0;
  const pvy = MOVE[7] ?? 0;
  const sy = (y * SUB) | 0;
  if (solidAtSub(layers, (x * SUB) | 0, sy) !== 0) return;
  const speed = Math.sqrt(vx * vx + vy * vy);
  let slidY = false;
  if (solidAtSub(layers, (nx * SUB) | 0, sy) !== 0) {
    nx = x;
    if (wander) {
      vx = -vx;
    } else {
      const side = pvy !== 0 ? pvy : vy;
      vy = (side > 0 || (side === 0 && (i & 1) === 0) ? 1 : -1) * speed; // signo entero: sin elegir doubles
      vx = 0;
      ny = y + vy;
      if (ny < 0 || ny >= height) ny = y;
      slidY = true;
    }
  }
  if (solidAtSub(layers, (nx * SUB) | 0, (ny * SUB) | 0) !== 0) {
    ny = y;
    if (wander || slidY) {
      vy = -vy;
    } else {
      const side = pvx !== 0 ? pvx : vx;
      vx = (side > 0 || (side === 0 && (i & 1) === 0) ? 1 : -1) * speed;
      vy = 0;
      nx = x + vx;
      if (nx < 0 || nx >= width || solidAtSub(layers, (nx * SUB) | 0, sy) !== 0) {
        nx = x;
        vx = -vx;
      }
    }
  }
  MOVE[2] = nx;
  MOVE[3] = ny;
  MOVE[4] = vx;
  MOVE[5] = vy;
}
