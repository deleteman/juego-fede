// Comandos tipados que el input despacha hacia la sim.
import type { Command } from '@barbecho/sim';

export type { Command };

/** Dirección del joystick; la sim la sanea, aquí no se valida nada de juego. */
export function moveIntent(dx: number, dy: number): Command {
  return { type: 'setMoveIntent', dx, dy };
}
