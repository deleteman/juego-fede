// Bloque de luces del snapshot (v10), tras los proyectiles: las fuentes de luz de `fields`, hasta MAX_LIGHT_VIEWS.
// Cabecera u8 cuántas; por luz: x f32 · y f32 (tiles) · radius f32 (tiles) · level f32. Son las mismas fuentes con
// las que los zombies ven al jugador: lo que el render alumbra es lo que la sim considera iluminado.
import type { World } from '../world/world';

export const MAX_LIGHT_VIEWS = 16;
const ENTRY = 16;
export const LIGHTS_BYTES = 1 + MAX_LIGHT_VIEWS * ENTRY;

export type LightView = {
  count: number;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly radius: Float32Array;
  readonly level: Float32Array;
};

export function createLightView(): LightView {
  return {
    count: 0,
    x: new Float32Array(MAX_LIGHT_VIEWS),
    y: new Float32Array(MAX_LIGHT_VIEWS),
    radius: new Float32Array(MAX_LIGHT_VIEWS),
    level: new Float32Array(MAX_LIGHT_VIEWS),
  };
}

export function copyLightView(from: LightView, to: LightView): void {
  to.count = from.count;
  to.x.set(from.x);
  to.y.set(from.y);
  to.radius.set(from.radius);
  to.level.set(from.level);
}

export function writeLights(view: DataView, start: number, world: World): void {
  const f = world.fields;
  const n = Math.min(f.lightCount, MAX_LIGHT_VIEWS);
  view.setUint8(start, n);
  for (let i = 0, o = start + 1; i < n; i++, o += ENTRY) {
    view.setFloat32(o, f.lightX[i] ?? 0, true);
    view.setFloat32(o + 4, f.lightY[i] ?? 0, true);
    view.setFloat32(o + 8, f.lightRadius[i] ?? 0, true);
    view.setFloat32(o + 12, f.lightLevel[i] ?? 0, true);
  }
}

export function readLights(view: DataView, start: number, out: LightView): void {
  const n = Math.min(view.getUint8(start), MAX_LIGHT_VIEWS);
  out.count = n;
  for (let i = 0, o = start + 1; i < n; i++, o += ENTRY) {
    out.x[i] = view.getFloat32(o, true);
    out.y[i] = view.getFloat32(o + 4, true);
    out.radius[i] = view.getFloat32(o + 8, true);
    out.level[i] = view.getFloat32(o + 12, true);
  }
}
