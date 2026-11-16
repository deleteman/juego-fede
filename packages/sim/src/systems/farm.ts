// Granja: humedad del suelo, crecimiento y muerte de cultivos, una pasada por hora de juego.
// Toca: weather (lluvia, estación), player (comandos con alcance) y, más adelante, inventory y fields.
import { calendarAt, createCalendar, ticksPerHour } from '../core/calendar';
import type { TickCtx } from '../tick';
import { TILLED } from '../world/farm';
import { NO_EVENT, type World } from '../world/world';
import { farmTables } from './farm-tables';

export const FARM_EVENTS = {
  tilled: 'soil.tilled',
  planted: 'crop.planted',
  watered: 'crop.watered',
  ready: 'crop.ready',
  harvested: 'crop.harvested',
  withered: 'crop.withered',
  rejected: 'farm.rejected',
} as const;

/** Motivo de `crop.withered` (actors[2]). */
export const WITHER = { drought: 0, season: 1, overripe: 2, spores: 3 } as const;

const cal = createCalendar();
const GROWTH_EPS = 1e-4;

export function updateFarm(world: World, ctx: TickCtx): void {
  const { config, farm: params } = ctx.content;
  if (world.tick % ticksPerHour(config.ticksPerDay) !== 0) return;
  calendarAt(world.tick, config, cal);
  const t = farmTables(ctx.content);
  const f = world.farm;
  const n = f.width * f.height;
  const seasonBit = 1 << cal.season;
  const newSeason = cal.dayInSeason === 0 && cal.hour === 0;
  const lit = cal.hour >= config.dawnHour && cal.hour < config.duskHour;
  const rain = world.weather.precip !== 0 ? params.rainPerHour : 0;
  const evap =
    cal.season === 0
      ? params.evaporation.spring
      : cal.season === 1
        ? params.evaporation.summer
        : cal.season === 2
          ? params.evaporation.autumn
          : params.evaporation.winter;
  const { ripeHeat } = params;
  const heat =
    cal.season === 0
      ? ripeHeat.spring
      : cal.season === 1
        ? ripeHeat.summer
        : cal.season === 2
          ? ripeHeat.autumn
          : ripeHeat.winter;
  const seasonCause = world.weather.seasonEvent === NO_EVENT ? null : world.weather.seasonEvent;

  for (let i = 0; i < n; i++) {
    const base = t.baseMoisture[i] ?? 0;
    let m = f.moisture[i] ?? 0;
    m += rain - evap * (t.evapFactor[i] ?? 1) + (base - m) * (t.drainage[i] ?? 0);
    m = m < 0 ? 0 : m > 1 ? 1 : m;
    f.moisture[i] = m;

    const slot = f.crop[i] ?? 0;
    if (slot === 0) continue;
    const crop = t.crops.get(f.cropIds[slot - 1] ?? '');
    const growth = f.growth[i] ?? 0;
    if (crop === undefined) continue; // retirado de content: no cambia
    const cause = f.plantEvent[i] ?? 0;
    if (growth >= 1) {
      // Listo: se va pasando en la planta, llueva o no, y más deprisa con calor; a 2 se pudre.
      const over = growth + crop.ripeLossPerHour * heat;
      if (over >= 2) witherCrop(world, ctx, i, crop.order, WITHER.overripe, cause);
      else f.growth[i] = over;
      continue;
    }

    if ((crop.seasonMask & seasonBit) === 0) {
      if (newSeason) witherCrop(world, ctx, i, crop.order, WITHER.season, seasonCause);
      continue; // fuera de estación no crece (y al empezar una estación que no es la suya, muere)
    }
    if (m < crop.bandLo) {
      const dry = (f.dryHours[i] ?? 0) + 1;
      f.dryHours[i] = dry;
      if (dry >= params.droughtHours) witherCrop(world, ctx, i, crop.order, WITHER.drought, cause);
      continue;
    }
    f.dryHours[i] = 0;
    if (!lit || m > crop.bandHi || (ctx.content.terrain.shade[i] ?? 0) > crop.shadeMax) continue;
    // Margen: la suma en Float32 de growthDays · horas de luz pasos se queda en 0,99999.
    const next = growth + crop.growthPerHour;
    const done = next >= 1 - GROWTH_EPS;
    f.growth[i] = done ? 1 : next;
    if (done) ctx.emit({ type: FARM_EVENTS.ready, actors: [i, crop.order], cause });
  }
}

/** Mata el cultivo del tile `i` y deja los restos; `order` es su índice en content.cropOrder. */
export function witherCrop(
  world: World,
  ctx: TickCtx,
  i: number,
  order: number,
  reason: number,
  cause: number | null,
): void {
  const f = world.farm;
  f.crop[i] = 0;
  f.growth[i] = 0;
  f.dryHours[i] = 0;
  f.tilled[i] = TILLED.withered; // quedan los restos: hay que volver a labrar
  ctx.emit({ type: FARM_EVENTS.withered, actors: [i, order, reason], cause });
}
