// Calendario y clima: amanecer, atardecer y estaciones por reloj; lluvia y viento por Markov horario.
// Toca: farm (agua), fields (lluvia borra olor, viento arrastra), zombies (lluvia enmascara ruido).
import { SEASONS } from '@barbecho/content';
import { tickOfHour, ticksPerHour } from '../core/calendar';
import type { TickCtx } from '../tick';
import { NO_EVENT, type World } from '../world/world';

export const WEATHER_EVENTS = {
  dawn: 'day.dawn',
  dusk: 'day.dusk',
  season: 'season.start',
  rainStart: 'rain.start',
  rainStop: 'rain.stop',
  wind: 'wind.change',
} as const;

/** Índice del rumbo para una tirada `r` en [0, 1) según pesos no negativos. */
function pickWeighted(weights: readonly number[], r: number): number {
  let total = 0;
  for (let i = 0; i < weights.length; i++) total += weights[i] ?? 0;
  let acc = 0;
  const target = r * total;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i] ?? 0;
    if (target < acc) return i;
  }
  return weights.length - 1;
}

export function updateWeather(world: World, ctx: TickCtx): void {
  const cfg = ctx.content.config;
  const tpd = cfg.ticksPerDay;
  const inDay = world.tick % tpd;
  const day = (world.tick - inDay) / tpd;
  const season = Math.floor(day / cfg.daysPerSeason) % 4;
  const w = world.weather;

  if (inDay === 0 && day % cfg.daysPerSeason === 0) {
    w.seasonEvent = ctx.emit({ type: WEATHER_EVENTS.season, actors: [season], cause: null });
  }
  if (inDay === tickOfHour(cfg.dawnHour, tpd)) ctx.emit({ type: WEATHER_EVENTS.dawn, actors: [day + 1], cause: null });
  if (inDay === tickOfHour(cfg.duskHour, tpd)) ctx.emit({ type: WEATHER_EVENTS.dusk, actors: [day + 1], cause: null });
  if (inDay % ticksPerHour(tpd) !== 0) return;

  // Tres tiradas por hora, siempre: la secuencia no depende de lo que salga.
  const rng = ctx.rng.for('weather');
  const rRain = rng.nextFloat();
  const rShift = rng.nextFloat();
  const rDir = rng.nextFloat();
  const params = ctx.content.weather[SEASONS[season] ?? 'spring'];
  const cause = w.seasonEvent === NO_EVENT ? null : w.seasonEvent;

  if (w.precip === 0 && rRain < params.rainStart) {
    w.precip = 1;
    w.rainEvent = ctx.emit({ type: WEATHER_EVENTS.rainStart, actors: [], cause });
  } else if (w.precip !== 0 && rRain < params.rainStop) {
    w.precip = 0;
    ctx.emit({ type: WEATHER_EVENTS.rainStop, actors: [], cause });
  }
  if (rShift < params.windShift) {
    const dir = pickWeighted(params.windWeights, rDir);
    if (dir !== w.windDir) {
      w.windDir = dir;
      ctx.emit({ type: WEATHER_EVENTS.wind, actors: [dir], cause });
    }
  }
}
