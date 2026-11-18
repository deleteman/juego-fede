import { createLightView } from '@barbecho/sim';
import { describe, expect, it } from 'vitest';
import { flicker, packLights, SHADER_LIGHTS } from './night-lights';

const VIEW = { x: 0, y: 0, width: 480, height: 270 };

function lightsAt(...pts: [number, number, number][]): ReturnType<typeof createLightView> {
  const l = createLightView();
  pts.forEach(([x, y, r], i) => {
    l.x[i] = x;
    l.y[i] = y;
    l.radius[i] = r;
    l.level[i] = 0.8;
  });
  l.count = pts.length;
  return l;
}

describe('night-lights', () => {
  it('pasa posición y radio de tiles a píxeles de mundo cuando la luz está en pantalla', () => {
    const out = new Float32Array(SHADER_LIGHTS * 4);
    expect(packLights(lightsAt([10.5, 5.5, 4]), VIEW, 16, 0, out)).toBe(1);
    expect([out[0], out[1], out[2]]).toEqual([168, 88, 64]);
    expect(out[3]).toBeGreaterThan(0.8 * 0.87);
    expect(out[3]).toBeLessThanOrEqual(0.8);
  });

  it('descarta las luces cuyo círculo no toca la cámara', () => {
    const out = new Float32Array(SHADER_LIGHTS * 4);
    expect(packLights(lightsAt([100, 100, 4], [-3.5, 2, 4]), VIEW, 16, 0, out)).toBe(1);
    expect(out[0]).toBe(-56);
  });

  it('limpia las filas sobrantes de la vez anterior', () => {
    const out = new Float32Array(SHADER_LIGHTS * 4).fill(7);
    packLights(lightsAt(), VIEW, 16, 0, out);
    expect(out.every((v) => v === 0)).toBe(true);
  });

  it('parpadea entre 0 y 1 y cambia con el tiempo', () => {
    for (let t = 0; t < 5000; t += 37) {
      const f = flicker(t, 3);
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThanOrEqual(1);
    }
    expect(flicker(0, 0)).not.toBe(flicker(120, 0));
  });
});
