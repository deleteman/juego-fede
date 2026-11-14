// Jugador scripteado para simulaciones largas: rutina fija por hora del día, sin azar.
import type { Command } from '../../packages/sim/src/index';

/** Comando que el jugador envía antes del tick `t` (null = no toca el joystick). */
export type Script = (t: number) => Command | null;

/** Ocho direcciones unitarias; la diagonal mide 1 para que la intención nunca pase de 1. */
const D = Math.SQRT1_2;
const DIRECTIONS: readonly (readonly [number, number])[] = [
  [1, 0],
  [D, D],
  [0, 1],
  [-D, D],
  [-1, 0],
  [-D, -D],
  [0, -1],
  [D, -D],
];

/** Cada cuántos ticks cambia de rumbo mientras está activo. */
const LEG_TICKS = 120;

/** Crea la rutina: de día camina en una rosa de ocho rumbos (vuelve cerca del origen), de noche se queda quieto. */
export function scriptedPlayer(ticksPerDay: number): Script {
  // Solo vueltas completas a la rosa, para que cada día termine donde empezó.
  const loop = LEG_TICKS * DIRECTIONS.length;
  const nightStart = Math.max(loop, Math.floor((ticksPerDay * 0.75) / loop) * loop);
  return (t) => {
    const inDay = t % ticksPerDay;
    if (inDay === nightStart) return { type: 'setMoveIntent', dx: 0, dy: 0 };
    if (inDay > nightStart || inDay % LEG_TICKS !== 0) return null;
    const dir = DIRECTIONS[(inDay / LEG_TICKS) % DIRECTIONS.length] ?? [0, 0];
    return { type: 'setMoveIntent', dx: dir[0], dy: dir[1] };
  };
}
