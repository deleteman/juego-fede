// Luces de la sim → uniforms del shader de noche. Puro: se prueba sin Phaser. El shader solo pinta lo que esto le da.
import type { LightView } from '@barbecho/sim';

/** Luces que el shader admite; las que no caen en pantalla no ocupan sitio. */
export const SHADER_LIGHTS = 16;
/** Parpadeo del fuego: cuánto baja la intensidad como mucho (0–1). */
const FLICKER = 0.12;

export type Rect = { x: number; y: number; width: number; height: number };

/**
 * Rellena `out` (vec4 por luz: x, y, radio en píxeles de mundo, intensidad) con las luces que tocan `view`
 * (rect de cámara en píxeles de mundo). Devuelve cuántas. `timeMs` solo mueve el parpadeo; `tile` = píxeles por tile.
 */
export function packLights(
  lights: Readonly<LightView>,
  view: Readonly<Rect>,
  tile: number,
  timeMs: number,
  out: Float32Array,
): number {
  let n = 0;
  for (let i = 0; i < lights.count && n < SHADER_LIGHTS; i++) {
    // Centro de la luz en píxeles: la sim da el centro del tile (x + 0,5).
    const x = (lights.x[i] ?? 0) * tile;
    const y = (lights.y[i] ?? 0) * tile;
    const r = (lights.radius[i] ?? 0) * tile;
    if (r <= 0) continue;
    if (x + r < view.x || x - r > view.x + view.width || y + r < view.y || y - r > view.y + view.height) continue;
    out[n * 4] = x;
    out[n * 4 + 1] = y;
    out[n * 4 + 2] = r;
    out[n * 4 + 3] = Math.min(1, lights.level[i] ?? 0) * (1 - FLICKER * flicker(timeMs, i));
    n++;
  }
  for (let k = n * 4; k < SHADER_LIGHTS * 4; k++) out[k] = 0;
  return n;
}

/** 0–1, suave y distinto por luz: dos senos de periodos primos entre sí. */
export function flicker(timeMs: number, index: number): number {
  const t = timeMs / 1000 + index * 1.7;
  return 0.5 + 0.3 * Math.sin(t * 7.3) + 0.2 * Math.sin(t * 13.1);
}
