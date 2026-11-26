// Cielo (tinte de día y noche con las luces de la sim, en shader) y lluvia, fijos a la cámara. Pool de gotas: nada se crea por frame.
import type { Content } from '@barbecho/content';
import { calendarAt, createCalendar, SNAP_FLAG, type SnapshotFrame } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH, TILE } from '../app';
import { packLights, SHADER_LIGHTS } from './night-lights';
import { createNightShader, type NightUniforms } from './shaders/night';
import { skyTint, type Tint } from './sky';

const DROPS = 80;
const DROP_SPEED = 260; // px/s
/** Desplazamiento horizontal de la lluvia por rumbo del viento (n, ne, e, se, s, sw, w, nw). */
/** Inclinación de la lluvia por rumbo; el rumbo es de dónde sopla (como en la sim): del este cae hacia el oeste. */
const WIND_X = [0, -0.5, -0.8, -0.5, 0, 0.5, 0.8, 0.5];

export type WeatherView = { update(frame: Readonly<SnapshotFrame>, deltaMs: number): void };

export function createWeatherView(scene: Phaser.Scene, content: Content, depth: number): WeatherView {
  const night: NightUniforms = { tint: 0, alpha: 0, lights: new Float32Array(SHADER_LIGHTS * 4) };
  createNightShader(scene, BASE_WIDTH, BASE_HEIGHT, night).setDepth(depth);
  const cam = scene.cameras.main;
  const drops: Phaser.GameObjects.Rectangle[] = [];
  for (let i = 0; i < DROPS; i++) {
    // Posición inicial al azar (solo visual: el azar de la sim va por su rng); un patrón fijo se ve en líneas.
    const d = scene.add.rectangle(Math.random() * BASE_WIDTH, Math.random() * BASE_HEIGHT, 1, 5, 0xa8c4e0, 0.7);
    drops.push(
      d
        .setScrollFactor(0)
        .setDepth(depth + 0.1)
        .setVisible(false),
    );
  }
  const cal = createCalendar();
  const tint: Tint = { color: 0, alpha: 0 };
  let clock = 0;
  let raining = false;

  return {
    update(frame, deltaMs) {
      calendarAt(frame.tick, content.config, cal);
      skyTint(cal.hour, content.config.dawnHour, content.config.duskHour, tint);
      night.tint = tint.color;
      night.alpha = tint.alpha;
      clock += deltaMs;
      packLights(frame.lights, cam.worldView, TILE, clock, night.lights);

      const nowRaining = (frame.flags & SNAP_FLAG.raining) !== 0;
      if (nowRaining !== raining) {
        raining = nowRaining;
        for (const d of drops) d.setVisible(raining);
      }
      if (!raining) return;
      const dy = (DROP_SPEED * deltaMs) / 1000;
      const dx = dy * (WIND_X[frame.windDir] ?? 0);
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        if (d === undefined) continue;
        // Cada gota a su velocidad (±25 %): sin esto caen en bloque.
        const k = 0.75 + ((i * 37) % 50) / 100;
        d.x += dx * k;
        d.y += dy * k;
        if (d.y > BASE_HEIGHT) d.y -= BASE_HEIGHT;
        if (d.x > BASE_WIDTH) d.x -= BASE_WIDTH;
        else if (d.x < 0) d.x += BASE_WIDTH;
      }
    },
  };
}
