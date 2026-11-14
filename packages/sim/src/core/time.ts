// Reloj de juego derivado del tick. Admite ticks fraccionarios para el render interpolado.

export type GameTime = {
  /** Día desde el inicio, empezando en 0. */
  day: number;
  /** Fracción del día en [0, 1): 0 = medianoche. */
  dayFraction: number;
};

export function createGameTime(): GameTime {
  return { day: 0, dayFraction: 0 };
}

/** Rellena `out` in place con el día y la hora del tick dado. */
export function gameTime(tick: number, ticksPerDay: number, out: GameTime): GameTime {
  const day = Math.floor(tick / ticksPerDay);
  out.day = day;
  out.dayFraction = (tick - day * ticksPerDay) / ticksPerDay;
  return out;
}
