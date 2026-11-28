// Fuego: cada `stepTicks` las casillas que arden intentan prender a sus 4 vecinas según su combustible, la humedad
// del suelo y el viento (a favor prende más), y se consumen hasta quedar en ceniza. La lluvia lo frena y lo apaga.
// Toca: farm (quema cultivos y restos), mycelium (mata esporas y nodos), fields (quema las esporas del aire, emite
// luz y crepita: los zombies lo oyen y lo ven).
import { ticksPerHour } from '../core/calendar';
import type { TickCtx } from '../tick';
import { TILLED } from '../world/farm';
import { addLight, emitSound, removeLight } from '../world/fields';
import { FUEL, type Fire } from '../world/fire';
import { NO_EVENT, type World } from '../world/world';
import { FUEL_SCALE, fireTables, fuelAt, fuelKindAt, SIDE_DX, SIDE_DY } from './fire-tables';
import { CLEARED_BY, clearNodeAt } from './mycelium';
import { clearCorpses } from './corpses';
import { treeLayers } from '../world/trees';

export const FIRE_EVENTS = {
  ignited: 'fire.ignited',
  spread: 'fire.spread',
  out: 'fire.out',
  cropBurned: 'crop.burned',
} as const;

/** Resolución de la tirada de prender: una tirada entera por vecino, comparada con la probabilidad escalada. */
const ROLL = 1 << 16;

export function updateFire(world: World, ctx: TickCtx): void {
  const fire = world.fire;
  const p = ctx.content.fire;
  if (fire.ashCount > 0 && world.tick % ticksPerHour(ctx.content.config.ticksPerDay) === 0) wearAsh(fire);
  if (fire.count === 0 || world.tick % p.stepTicks !== 0) return;

  const t = fireTables(ctx.content);
  const farm = world.farm;
  const w = fire.width;
  const h = fire.height;
  const rain = world.weather.precip === 1;
  const rainFactor = rain ? p.rainSpread : 1;
  const consume = 1 + (rain ? p.rainBurnSteps : 0);
  const base = 4 * (world.weather.windDir & 7);
  const rng = ctx.rng.for('fire');
  const start = fire.count;

  const cleared = treeLayers(world.trees, ctx.content).cleared;
  for (let b = 0; b < start; b++) {
    const from = fire.burning[b] ?? 0;
    const x = from % w;
    const y = (from - x) / w;
    for (let s = 0; s < 4; s++) {
      const nx = x + (SIDE_DX[s] ?? 0);
      const ny = y + (SIDE_DY[s] ?? 0);
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx;
      if (fire.left[j] !== 0 || fire.ash[j] !== 0) continue;
      const fuel = fuelAt(t, farm, cleared, j);
      if (fuel === 0) continue;
      const damp = Math.max(0, 1 - (farm.moisture[j] ?? 0) * p.moistureResist);
      const chance = ((t.sideChance[base + s] ?? 0) * fuel * damp * rainFactor * ROLL) / FUEL_SCALE;
      if (rng.nextInt(ROLL) >= chance) continue;
      if (fire.count >= p.maxBurning) break;
      spreadTo(world, ctx, from, j, fuelKindAt(t, farm, cleared, j));
    }
    const left = fire.left[from] ?? 0;
    fire.left[from] = Math.max(0, left - consume);
  }

  // Hacia atrás: el swap-remove trae al hueco una fila ya revisada.
  for (let b = fire.count - 1; b >= 0; b--) {
    const i = fire.burning[b] ?? 0;
    if (fire.left[i] !== 0) continue;
    fire.ash[i] = p.ashHours;
    fire.ashCount++;
    fire.count--;
    fire.burning[b] = fire.burning[fire.count] ?? 0;
    fire.burning[fire.count] = 0;
  }

  fire.steps++;
  if (fire.count === 0) {
    ctx.emit({ type: FIRE_EVENTS.out, actors: [fire.burned], cause: fire.episode });
    removeLight(world.fields, lightRow(world, fire.episode));
    fire.episode = NO_EVENT;
    fire.burned = 0;
    fire.steps = 0;
    return;
  }
  glow(world, ctx);
}

/** Prende el tile `i` (ya comprobado: tiene combustible y no arde). `kind` es su clase de FUEL. */
export function catchTile(world: World, ctx: TickCtx, i: number, kind: number, cause: number): void {
  const fire = world.fire;
  const farm = world.farm;
  const p = ctx.content.fire;
  fire.left[i] = p.burnSteps;
  fire.kind[i] = kind;
  fire.cause[i] = cause;
  fire.burning[fire.count++] = i;
  fire.burned++;

  const slot = farm.crop[i] ?? 0;
  if (slot !== 0) {
    const order = ctx.content.cropOrder.indexOf(farm.cropIds[slot - 1] ?? '');
    ctx.emit({ type: FIRE_EVENTS.cropBurned, actors: [i, order], cause });
    farm.crop[i] = 0;
    farm.growth[i] = 0;
    farm.dryHours[i] = 0;
  }
  if (farm.tilled[i] === TILLED.withered) farm.tilled[i] = TILLED.no; // los restos arden: no queda materia orgánica

  clearNodeAt(world, ctx, i, CLEARED_BY.fire, cause);
  clearCorpses(world, ctx, i, CLEARED_BY.fire, cause); // los cadáveres arden
  const f = world.fields;
  const x = i % fire.width;
  const cx = Math.min(f.cellsW - 1, (x / f.cellTiles) | 0);
  const cy = Math.min(f.cellsH - 1, ((i - x) / fire.width / f.cellTiles) | 0);
  const c = cy * f.cellsW + cx;
  f.spores[c] = (f.spores[c] ?? 0) * p.airSporeKeep;
}

/** El fuego pasa de `from` a `to`; si cambia de clase (de la hierba al trigo), la Crónica lo cuenta. */
function spreadTo(world: World, ctx: TickCtx, from: number, to: number, kind: number): void {
  const fire = world.fire;
  const fromKind = fire.kind[from] ?? FUEL.grass;
  let cause = fire.cause[from] ?? NO_EVENT;
  if (kind !== fromKind) {
    cause = ctx.emit({ type: FIRE_EVENTS.spread, actors: [from, to, fromKind, kind], cause });
  }
  catchTile(world, ctx, to, kind, cause);
}

/** Luz en el centro del incendio, que crece con él; crepita cada `crackleSteps` pasos. */
function glow(world: World, ctx: TickCtx): void {
  const fire = world.fire;
  const p = ctx.content.fire;
  const f = world.fields;
  let sx = 0;
  let sy = 0;
  for (let b = 0; b < fire.count; b++) {
    const i = fire.burning[b] ?? 0;
    const x = i % fire.width;
    sx += x;
    sy += (i - x) / fire.width;
  }
  // Centro en el tile y radio entero: la luz solo se mueve (y fields solo la recalcula) cuando cambian.
  const cx = Math.floor(sx / fire.count) + 0.5;
  const cy = Math.floor(sy / fire.count) + 0.5;
  const radius = Math.floor(Math.min(p.light.maxRadius, p.light.radius + p.light.radiusPerTile * (fire.count - 1)));
  const row = lightRow(world, fire.episode);
  if (row < 0 || f.lightX[row] !== cx || f.lightY[row] !== cy || f.lightRadius[row] !== radius) {
    removeLight(f, row);
    addLight(f, cx, cy, p.light.level, Math.max(1, radius), fire.episode);
  }
  if (fire.steps % p.sound.crackleSteps === 0) {
    emitSound(f, ctx.content.fields.sound, cx, cy, p.sound.crackle, fire.episode);
  }
}

/** Fila de la luz del incendio (la que tiene su causa), o −1. */
function lightRow(world: World, episode: number): number {
  const f = world.fields;
  if (episode === NO_EVENT) return -1;
  for (let k = 0; k < f.lightCount; k++) if (f.lightCause[k] === episode) return k;
  return -1;
}

/** Una hora menos de ceniza en cada tile quemado. */
function wearAsh(fire: Fire): void {
  let count = 0;
  const n = fire.width * fire.height;
  for (let i = 0; i < n; i++) {
    const a = fire.ash[i] ?? 0;
    if (a === 0) continue;
    fire.ash[i] = a - 1;
    if (a > 1) count++;
  }
  fire.ashCount = count;
}
