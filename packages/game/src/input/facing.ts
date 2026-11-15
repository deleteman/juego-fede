// Hacia dónde mira el jugador (última dirección del joystick, en 8 direcciones) y el tile que tiene delante.
// Sin Phaser: se testea solo. No decide qué se hace en ese tile; eso es `contextAction` de la sim.
import type { Vec } from './stick';

/** sin(22,5°): por debajo, el eje no cuenta y la dirección se queda en el eje dominante. */
const AXIS = 0.38;
/** Intención mínima para girar: un roce del stick no cambia el tile al que se apunta. */
const MIN_INTENT = 0.25;

/** Actualiza `facing` (componentes −1, 0 o 1) con la intención actual; parado, conserva la última. */
export function updateFacing(intent: Readonly<Vec>, facing: Vec): Vec {
  const len = Math.hypot(intent.x, intent.y);
  if (len < MIN_INTENT) return facing;
  facing.x = Math.abs(intent.x) / len > AXIS ? Math.sign(intent.x) : 0;
  facing.y = Math.abs(intent.y) / len > AXIS ? Math.sign(intent.y) : 0;
  return facing;
}

/** Tile delante del jugador: el suyo (posición redondeada, en tiles) más la dirección a la que mira. */
export function targetTile(px: number, py: number, facing: Readonly<Vec>, out: Vec): Vec {
  out.x = Math.round(px) + facing.x;
  out.y = Math.round(py) + facing.y;
  return out;
}
