// Calendario derivado del tick: no es estado, se calcula. Admite ticks fraccionarios (render interpolado).
import type { Config } from '@barbecho/content';

type CalendarConfig = Pick<Config, 'ticksPerDay' | 'daysPerSeason'>;

export type Calendar = {
  /** Día desde el inicio, empezando en 0. */
  day: number;
  /** Índice en SEASONS (0 = primavera). */
  season: number;
  /** Día dentro de la estación, empezando en 0. */
  dayInSeason: number;
  /** Año, empezando en 0. */
  year: number;
  /** Hora del día en [0, 24). */
  hour: number;
};

export function createCalendar(): Calendar {
  return { day: 0, season: 0, dayInSeason: 0, year: 0, hour: 0 };
}

/** Rellena `out` in place; sin asignaciones. */
export function calendarAt(tick: number, config: CalendarConfig, out: Calendar): Calendar {
  const day = Math.floor(tick / config.ticksPerDay);
  const seasonsElapsed = Math.floor(day / config.daysPerSeason);
  out.day = day;
  out.season = seasonsElapsed % 4;
  out.dayInSeason = day - seasonsElapsed * config.daysPerSeason;
  out.year = Math.floor(seasonsElapsed / 4);
  out.hour = ((tick - day * config.ticksPerDay) / config.ticksPerDay) * 24;
  return out;
}

/** Tick dentro del día en que cae `hour` (redondeado al tick más cercano). */
export function tickOfHour(hour: number, ticksPerDay: number): number {
  return Math.round((hour / 24) * ticksPerDay) % ticksPerDay;
}

/** Ticks por hora de juego (al menos 1). */
export function ticksPerHour(ticksPerDay: number): number {
  return Math.max(1, Math.floor(ticksPerDay / 24));
}

/** De noche = desde el atardecer hasta el amanecer. */
export function isNightAt(tick: number, config: Pick<Config, 'ticksPerDay' | 'dawnHour' | 'duskHour'>): boolean {
  const { ticksPerDay, dawnHour, duskHour } = config;
  const inDay = tick % ticksPerDay;
  return inDay >= tickOfHour(duskHour, ticksPerDay) || inDay < tickOfHour(dawnHour, ticksPerDay);
}
