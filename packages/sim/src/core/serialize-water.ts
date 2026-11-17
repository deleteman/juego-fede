// Bloque water del guardado (v13+), little-endian: lo que la lluvia deja encima del suelo.
// rainEvent u32 · puddleEvent u32 · puddlePeak u32 · n u32 · puddle n×f32 · soakHours n×u8
// n = width·height de la granja ya leída; si no coincide, el guardado está roto.
import type { Farm } from '../world/farm';
import type { Weather } from '../world/world';

export function waterBytes(farm: Farm): number {
  return 16 + farm.width * farm.height * 5;
}

export function writeWater(view: DataView, start: number, farm: Farm, weather: Weather): number {
  const n = farm.width * farm.height;
  let o = start;
  view.setUint32(o, weather.rainEvent, true);
  view.setUint32(o + 4, farm.puddleEvent, true);
  view.setUint32(o + 8, farm.puddlePeak, true);
  view.setUint32(o + 12, n, true);
  o += 16;
  for (let i = 0; i < n; i++, o += 4) view.setFloat32(o, farm.puddle[i] ?? 0, true);
  for (let i = 0; i < n; i++) view.setUint8(o++, farm.soakHours[i] ?? 0);
  return o;
}

/** Rellena `farm` y `weather` (ya leídos de sus bloques) y devuelve el desplazamiento siguiente. */
export function readWater(view: DataView, start: number, farm: Farm, weather: Weather): number {
  let o = start;
  weather.rainEvent = view.getUint32(o, true);
  farm.puddleEvent = view.getUint32(o + 4, true);
  farm.puddlePeak = view.getUint32(o + 8, true);
  const n = view.getUint32(o + 12, true);
  if (n !== farm.width * farm.height) throw new RangeError('bloque water de otro tamaño que la granja');
  o += 16;
  for (let i = 0; i < n; i++, o += 4) farm.puddle[i] = view.getFloat32(o, true);
  for (let i = 0; i < n; i++) farm.soakHours[i] = view.getUint8(o++);
  return o;
}
