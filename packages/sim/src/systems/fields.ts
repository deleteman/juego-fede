// Campos de estímulo: el jugador deja olor; olor y esporas viajan con el viento y decaen
// (la lluvia borra el olor); los sonidos decaen y se apagan; la luz se recalcula si hace falta.
// No emite eventos: un campo es continuo; quien deposita o suena ya emite el suyo con su causa.
import type { Content } from '@barbecho/content';
import { isNightAt, ticksPerHour } from '../core/calendar';
import { wallsBetween, type WallGrid } from '../core/line-of-sight';
import type { TickCtx } from '../tick';
import { cellOf, fieldScratch, removeSound, type Fields, type FieldScratch } from '../world/fields';
import type { World } from '../world/world';
import { treeLayers } from '../world/trees';
import { measureNewSounds } from './sound-reach';

// Parámetros por tick en un Float64Array (índices K_*): pasar doubles sueltos a una función que V8
// no inlinea los encaja en HeapNumber y asigna en cada tick (`pnpm bench:alloc`).
const K_SMELL_KEEP = 0;
const K_SMELL_RAIN_KEEP = 1;
const K_SPORES_KEEP = 2;
const K_SOUND_KEEP = 3;
const K_PLAYER_SMELL = 4;
const K_FLOOR = 5;
const K_AUDIBLE = 6;
/** 8 rumbos × (dx, dy) en celdas por tick, desde K_SMELL_SHIFT y K_SPORES_SHIFT. */
const K_SMELL_SHIFT = 8;
const K_SPORES_SHIFT = 24;
const K_SIZE = 40;

const cache = new WeakMap<Content, Float64Array>();

/** El viento «del norte» (rumbo 0) empuja hacia el sur (+y); los rumbos giran en sentido horario. */
function writeShifts(k: Float64Array, base: number, cellsPerTick: number): void {
  for (let d = 0; d < 8; d++) {
    const a = (d * Math.PI) / 4;
    k[base + 2 * d] = -Math.sin(a) * cellsPerTick;
    k[base + 2 * d + 1] = Math.cos(a) * cellsPerTick;
  }
}

/** Tablas derivadas del contenido: se calculan una vez por bundle (no por tick). */
export function fieldTables(content: Content): Float64Array {
  const hit = cache.get(content);
  if (hit !== undefined) return hit;
  const perHour = ticksPerHour(content.config.ticksPerDay);
  const { smell, spores, sound, floor } = content.fields;
  const keep = (halfLifeTicks: number): number => Math.pow(0.5, 1 / halfLifeTicks);
  const k = new Float64Array(K_SIZE);
  k[K_SMELL_KEEP] = keep(smell.halfLifeHours * perHour);
  k[K_SMELL_RAIN_KEEP] = keep(smell.rainHalfLifeHours * perHour);
  k[K_SPORES_KEEP] = keep(spores.halfLifeHours * perHour);
  k[K_SOUND_KEEP] = keep(sound.halfLifeTicks);
  k[K_PLAYER_SMELL] = smell.playerPerHour / perHour;
  k[K_FLOOR] = floor;
  k[K_AUDIBLE] = sound.audible;
  writeShifts(k, K_SMELL_SHIFT, smell.windCellsPerHour / perHour);
  writeShifts(k, K_SPORES_SHIFT, spores.windCellsPerHour / perHour);
  cache.set(content, k);
  return k;
}

/**
 * Advección semilagrangiana: cada celda toma el valor que el viento trae desde (x − sx, y − sy),
 * interpolado; lo que entra desde fuera del mapa es 0. Después decae (k[keepAt]) y recorta a floor.
 */
function advect(
  src: Float32Array,
  dst: Float32Array,
  w: number,
  h: number,
  k: Float64Array,
  shiftAt: number,
  keepAt: number,
): void {
  const sx = k[shiftAt] ?? 0;
  const sy = k[shiftAt + 1] ?? 0;
  const keep = k[keepAt] ?? 0;
  const floor = k[K_FLOOR] ?? 0;
  const ox = Math.floor(-sx);
  const oy = Math.floor(-sy);
  const fx = -sx - ox;
  const fy = -sy - oy;
  const w00 = (1 - fx) * (1 - fy) * keep;
  const w10 = fx * (1 - fy) * keep;
  const w01 = (1 - fx) * fy * keep;
  const w11 = fx * fy * keep;
  for (let y = 0; y < h; y++) {
    const y0 = y + oy;
    const y1 = y0 + 1;
    const in0 = y0 >= 0 && y0 < h;
    const in1 = y1 >= 0 && y1 < h;
    for (let x = 0; x < w; x++) {
      const x0 = x + ox;
      const x1 = x0 + 1;
      const inX0 = x0 >= 0 && x0 < w;
      const inX1 = x1 >= 0 && x1 < w;
      let v = 0;
      if (in0 && inX0) v += (src[y0 * w + x0] ?? 0) * w00;
      if (in0 && inX1) v += (src[y0 * w + x1] ?? 0) * w10;
      if (in1 && inX0) v += (src[y1 * w + x0] ?? 0) * w01;
      if (in1 && inX1) v += (src[y1 * w + x1] ?? 0) * w11;
      dst[y * w + x] = v < floor ? 0 : v;
    }
  }
}

function updateSounds(f: Fields, k: Float64Array): void {
  const keep = k[K_SOUND_KEEP] ?? 0;
  const audible = k[K_AUDIBLE] ?? 0;
  for (let i = f.soundCount - 1; i >= 0; i--) {
    const level = (f.soundLevel[i] ?? 0) * keep;
    if (level < audible) {
      removeSound(f, i);
      continue;
    }
    f.soundLevel[i] = level;
    const age = f.soundAge[i] ?? 0;
    if (age < 0xffff) f.soundAge[i] = age + 1;
  }
}

/** Luz por celda: suma de las fuentes con línea de visión al centro de la celda; 0 de día. */
export function rebuildLight(f: Fields, out: Float32Array, terrain: WallGrid, night: boolean): void {
  out.fill(0);
  if (!night) return;
  const t = f.cellTiles;
  for (let s = 0; s < f.lightCount; s++) {
    const lx = f.lightX[s] ?? 0;
    const ly = f.lightY[s] ?? 0;
    const r = f.lightRadius[s] ?? 0;
    const level = f.lightLevel[s] ?? 0;
    const cx0 = Math.max(0, Math.floor((lx - r) / t));
    const cx1 = Math.min(f.cellsW - 1, Math.floor((lx + r) / t));
    const cy0 = Math.max(0, Math.floor((ly - r) / t));
    const cy1 = Math.min(f.cellsH - 1, Math.floor((ly + r) / t));
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const px = (cx + 0.5) * t;
        const py = (cy + 0.5) * t;
        const d = Math.sqrt((px - lx) * (px - lx) + (py - ly) * (py - ly)); // Math.hypot encaja doubles (sim.md)
        if (d >= r) continue;
        if (wallsBetween(terrain, lx, ly, px, py, 1) > 0) continue;
        const i = cy * f.cellsW + cx;
        out[i] = (out[i] ?? 0) + level * (1 - d / r);
      }
    }
  }
}

export function updateFields(world: World, ctx: TickCtx): void {
  const f = world.fields;
  const { content } = ctx;
  const k = fieldTables(content);
  const s: FieldScratch = fieldScratch(f);
  const dir = world.weather.windDir & 7;

  const here = cellOf(f, world.player.x, world.player.y);
  f.smell[here] = (f.smell[here] ?? 0) + (k[K_PLAYER_SMELL] ?? 0);

  const smellKeep = world.weather.precip === 1 ? K_SMELL_RAIN_KEEP : K_SMELL_KEEP;
  advect(f.smell, s.smellNext, f.cellsW, f.cellsH, k, K_SMELL_SHIFT + 2 * dir, smellKeep);
  const smell = f.smell;
  f.smell = s.smellNext;
  s.smellNext = smell;

  advect(f.spores, s.sporesNext, f.cellsW, f.cellsH, k, K_SPORES_SHIFT + 2 * dir, K_SPORES_KEEP);
  const spores = f.spores;
  f.spores = s.sporesNext;
  s.sporesNext = spores;

  // Antes de envejecerlos: los pulsos nuevos (edad 0) se miden con el nivel con que se emitieron.
  measureNewSounds(world, content, k[K_SOUND_KEEP] ?? 0);
  updateSounds(f, k);

  const night = isNightAt(world.tick, content.config) ? 1 : 0;
  if (s.lightDirty === 1 || s.lightNight !== night) {
    rebuildLight(f, s.light, treeLayers(world.trees, content), night === 1);
    s.lightDirty = 0;
    s.lightNight = night;
  }
}
