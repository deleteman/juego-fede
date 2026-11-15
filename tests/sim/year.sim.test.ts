import { describe, expect, it } from 'vitest';
import { CONTENT, SEASONS } from '../../packages/content/src/index';
import { calendarAt, createCalendar, ticksPerHour, WEATHER_EVENTS } from '../../packages/sim/src/index';
import { simulate } from '../../packages/tools/src/simulate';

/** 20 seeds: la fracción de lluvia por seed varía ~0,09 (invierno, medido con 40); la media de 20, ~0,02. */
const SEEDS = Array.from({ length: 20 }, (_, i) => i * 7919 + 1);
const DAYS_PER_YEAR = CONTENT.config.daysPerSeason * 4;
/** Margen absoluto sobre la fracción media de horas con lluvia: ~3σ de la media de 20 seeds. */
const TOLERANCE = 0.06;

/** Fracción de horas con lluvia que da la cadena de Markov a largo plazo. */
function expectedRain(season: (typeof SEASONS)[number]): number {
  const w = CONTENT.weather[season];
  return w.rainStart / (w.rainStart + w.rainStop);
}

function runYear(seed: number): { rainyHours: number[]; hours: number[]; seasons: number[] } {
  const rainyHours = [0, 0, 0, 0];
  const hours = [0, 0, 0, 0];
  const seasons: number[] = [];
  const cal = createCalendar();
  const perHour = ticksPerHour(CONTENT.config.ticksPerDay);
  simulate({
    seed,
    days: DAYS_PER_YEAR,
    content: CONTENT,
    onTick: (w, events) => {
      for (const e of events) if (e.type === WEATHER_EVENTS.season) seasons.push(e.actors[0] ?? -1);
      // El tick ya avanzó: el clima observado es el del tick anterior, que es el que cae en la hora.
      if ((w.tick - 1) % perHour !== 0) return;
      const s = calendarAt(w.tick - 1, CONTENT.config, cal).season;
      hours[s] = (hours[s] ?? 0) + 1;
      if (w.weather.precip !== 0) rainyHours[s] = (rainyHours[s] ?? 0) + 1;
    },
  });
  return { rainyHours, hours, seasons };
}

describe('un año de clima', () => {
  const years = SEEDS.map(runYear);

  it('recorre las cuatro estaciones en orden cuando pasa un año', () => {
    for (const y of years) expect(y.seasons).toEqual([0, 1, 2, 3]);
  });

  it('llueve en cada estación lo que marca content, de media entre seeds', () => {
    SEASONS.forEach((season, i) => {
      const observed = years.reduce((acc, y) => acc + (y.rainyHours[i] ?? 0) / (y.hours[i] ?? 1), 0) / years.length;
      expect(Math.abs(observed - expectedRain(season)), `${season}: ${observed.toFixed(3)}`).toBeLessThan(TOLERANCE);
    });
  });

  it('el verano es la estación más seca y el invierno la más lluviosa', () => {
    const total = (i: number): number => years.reduce((acc, y) => acc + (y.rainyHours[i] ?? 0), 0);
    const bySeason = [0, 1, 2, 3].map(total);
    expect(Math.min(...bySeason)).toBe(bySeason[1]);
    expect(Math.max(...bySeason)).toBe(bySeason[3]);
  });
});
