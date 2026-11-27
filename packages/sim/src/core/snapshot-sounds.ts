// Bloque de ondas de sonido del snapshot (v16), tras los solares: los pulsos recién emitidos con su alcance por rumbo,
// para que el render dibuje hasta dónde los oye un zombie (muros y lluvia incluidos; lo mide la sim en sound-reach).
// Cabecera u8 cuántos · 3 —; por pulso: x f32 · y f32 · born u32 (tick en que se emitió) · SOUND_RAYS × u8 alcance
// (en 1/REACH_UNIT de tile). Van los de edad 1..SHOW_AGE: si el render se salta un frame no se pierde la onda; el
// render los distingue por (born, x, y).
import { fieldScratch, SOUND_RAYS } from '../world/fields';
import type { World } from '../world/world';

export const MAX_SOUND_VIEWS = 16;
/** Ticks que un pulso sigue en el snapshot tras medirse. */
const SHOW_AGE = 3;
const HEAD = 4;
const ENTRY = 12 + SOUND_RAYS;
export const SOUNDS_BYTES = HEAD + MAX_SOUND_VIEWS * ENTRY;

export type SoundView = {
  count: number;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly born: Uint32Array;
  /** MAX_SOUND_VIEWS × SOUND_RAYS. */
  readonly reach: Uint8Array;
};

export function createSoundView(): SoundView {
  return {
    count: 0,
    x: new Float32Array(MAX_SOUND_VIEWS),
    y: new Float32Array(MAX_SOUND_VIEWS),
    born: new Uint32Array(MAX_SOUND_VIEWS),
    reach: new Uint8Array(MAX_SOUND_VIEWS * SOUND_RAYS),
  };
}

export function copySoundView(from: SoundView, to: SoundView): void {
  to.count = from.count;
  to.x.set(from.x);
  to.y.set(from.y);
  to.born.set(from.born);
  to.reach.set(from.reach);
}

export function writeSounds(view: DataView, start: number, world: World): void {
  const f = world.fields;
  const reach = fieldScratch(f).soundReach;
  let n = 0;
  for (let i = 0; i < f.soundCount && n < MAX_SOUND_VIEWS; i++) {
    const age = f.soundAge[i] ?? 0;
    if (age < 1 || age > SHOW_AGE) continue;
    let any = 0;
    for (let r = 0; r < SOUND_RAYS; r++) any |= reach[i * SOUND_RAYS + r] ?? 0;
    if (any === 0) continue; // cargado de un guardado sin medir, o nadie lo oye
    const o = start + HEAD + n * ENTRY;
    view.setFloat32(o, f.soundX[i] ?? 0, true);
    view.setFloat32(o + 4, f.soundY[i] ?? 0, true);
    view.setUint32(o + 8, world.tick - age, true);
    for (let r = 0; r < SOUND_RAYS; r++) view.setUint8(o + 12 + r, reach[i * SOUND_RAYS + r] ?? 0);
    n++;
  }
  view.setUint8(start, n);
}

export function readSounds(view: DataView, start: number, out: SoundView): void {
  out.count = Math.min(view.getUint8(start), MAX_SOUND_VIEWS);
  for (let k = 0; k < out.count; k++) {
    const o = start + HEAD + k * ENTRY;
    out.x[k] = view.getFloat32(o, true);
    out.y[k] = view.getFloat32(o + 4, true);
    out.born[k] = view.getUint32(o + 8, true);
    for (let r = 0; r < SOUND_RAYS; r++) out.reach[k * SOUND_RAYS + r] = view.getUint8(o + 12 + r);
  }
}
