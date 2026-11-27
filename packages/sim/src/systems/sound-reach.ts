// Alcance de cada pulso de sonido por rumbo: hasta dónde lo oiría un zombie errante con los muros y la lluvia de ahora.
// Se mide una vez por pulso, en el paso de fields del tick en que se emite (edad 0), para que el render dibuje la onda
// real; no cambia nada de la sim. Mismo modelo que `loudestFrom` tras `updateSounds`: el frente llega a d en
// max(1, ⌈d / speed⌉) ticks, para entonces el nivel ha decaído keep^ticks, cae lineal hasta `soundRadius`, cada muro
// entre la fuente y el oyente lo multiplica por `wallLoss` y la lluvia por `rainMask`. Lo oye si llega a `hearing`.
import type { Content } from '@barbecho/content';
import { fieldScratch, REACH_UNIT, SOUND_RAYS } from '../world/fields';
import { treeLayers } from '../world/trees';
import type { World } from '../world/world';

/** Paso de la marcha por cada rumbo, en tiles; más fino que una casilla para no saltarse un muro. */
const STEP = 0.25;

/** cos y sin de cada rumbo, intercalados. */
const DIRS = new Float64Array(SOUND_RAYS * 2);
for (let r = 0; r < SOUND_RAYS; r++) {
  const a = (r * 2 * Math.PI) / SOUND_RAYS;
  DIRS[2 * r] = Math.cos(a);
  DIRS[2 * r + 1] = Math.sin(a);
}

// Parámetros de la medición en un Float64Array: pasar doubles sueltos a measureRay los encaja (sim.md).
const P_HEARING = 0;
const P_RAIN = 1;
const P_KEEP = 2;
const P_WALL_LOSS = 3;
const P_SPEED = 4;
const P = new Float64Array(5);

/** Mide los pulsos de edad 0. `keep` es lo que conserva el nivel por tick (0,5^(1/halfLifeTicks)). */
export function measureNewSounds(world: World, content: Content, keep: number): void {
  const f = world.fields;
  if (f.soundCount === 0) return;
  const reach = fieldScratch(f).soundReach;
  const walls = treeLayers(world.trees, content);
  const sound = content.fields.sound;
  P[P_HEARING] = content.zombies.errante.hearing;
  P[P_RAIN] = world.weather.precip === 1 ? sound.rainMask : 1;
  P[P_KEEP] = keep;
  P[P_WALL_LOSS] = sound.wallLoss;
  P[P_SPEED] = sound.speedTilesPerTick;
  for (let i = 0; i < f.soundCount; i++) {
    if ((f.soundAge[i] ?? 0) !== 0) continue;
    for (let r = 0; r < SOUND_RAYS; r++) {
      reach[i * SOUND_RAYS + r] = measureRay(f.soundX, f.soundY, f.soundLevel, f.soundRadius, i, r, walls);
    }
  }
}

/** Alcance en el rumbo `r` del pulso `i`, en 1/REACH_UNIT de tile. */
function measureRay(
  xs: Float32Array,
  ys: Float32Array,
  levels: Float32Array,
  radii: Float32Array,
  i: number,
  r: number,
  terrain: { readonly width: number; readonly height: number; readonly blocked: Uint8Array },
): number {
  const hearing = P[P_HEARING] ?? 0;
  const keep = P[P_KEEP] ?? 0;
  const wallLoss = P[P_WALL_LOSS] ?? 0;
  const speed = P[P_SPEED] ?? 1;
  const sx = xs[i] ?? 0;
  const sy = ys[i] ?? 0;
  const level0 = (levels[i] ?? 0) * (P[P_RAIN] ?? 1);
  const radius = radii[i] ?? 0;
  const dx = DIRS[2 * r] ?? 0;
  const dy = DIRS[2 * r + 1] ?? 0;
  const { width, height, blocked } = terrain;
  const source = (Math.floor(sy) | 0) * width + (Math.floor(sx) | 0);
  let prev = source;
  let prevBlocked = 0;
  let loss = 1;
  let best = 0;
  for (let s = 1; ; s++) {
    const d = s * STEP;
    if (d >= radius) break;
    const tx = Math.floor(sx + dx * d) | 0;
    const ty = Math.floor(sy + dy * d) | 0;
    if (tx < 0 || ty < 0 || tx >= width || ty >= height) break;
    const tile = ty * width + tx;
    if (tile !== prev) {
      // Como wallsBetweenTiles: cuentan las casillas bloqueadas que quedan entre la fuente y el oyente.
      if (prevBlocked === 1) loss *= wallLoss;
      prev = tile;
      prevBlocked = tile !== source && blocked[tile] === 1 ? 1 : 0;
    }
    const ticks = Math.max(1, Math.ceil(d / speed));
    const level = level0 * Math.pow(keep, ticks) * (1 - d / radius) * loss;
    if (level < hearing) break;
    best = d;
  }
  return Math.min(255, Math.round(best * REACH_UNIT));
}
