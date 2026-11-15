import { describe, expect, it } from 'vitest';
import { calendarAt, createCalendar, tickOfHour, ticksPerHour } from './calendar';

const config = { ticksPerDay: 100, daysPerSeason: 3 };

describe('calendar', () => {
  it('empieza en primavera del año 0 a medianoche cuando el tick es 0', () => {
    expect(calendarAt(0, config, createCalendar())).toEqual({ day: 0, season: 0, dayInSeason: 0, year: 0, hour: 0 });
  });

  it('cambia de estación cuando se cumplen daysPerSeason días', () => {
    const c = calendarAt(3 * 100 + 50, config, createCalendar());
    expect([c.season, c.dayInSeason, c.hour]).toEqual([1, 0, 12]);
  });

  it('pasa al año siguiente cuando terminan las cuatro estaciones', () => {
    const c = calendarAt(12 * 100, config, createCalendar());
    expect([c.year, c.season, c.day]).toEqual([1, 0, 12]);
  });

  it('sitúa la hora en su tick y nunca da cero ticks por hora', () => {
    expect(tickOfHour(6, 6000)).toBe(1500);
    expect(tickOfHour(6, 100)).toBe(25);
    expect(ticksPerHour(6000)).toBe(250);
    expect(ticksPerHour(10)).toBe(1);
  });
});
