// Pool fijo de partículas en coordenadas de mundo: rectángulos de 1–2 px creados una vez al arrancar.
// Al llenarse, la siguiente reemplaza a la más antigua (anillo): nunca se crea ni se destruye nada por frame.
import type * as Phaser from 'phaser';

export const PARTICLE = { spark: 0, smoke: 1, ash: 2, dust: 3, spore: 4, droplet: 5, chip: 6 } as const;
/**
 * Hacia dónde empuja el viento en x por rumbo (n, ne, e, se, s, sw, w, nw). El rumbo es de dónde sopla, como en la
 * sim (fields.ts): el viento del este lleva el humo, la lluvia y el olor hacia el oeste (x negativa).
 */
export const WIND_X: readonly number[] = [0, -0.7, -1, -0.7, 0, 0.7, 1, 0.7];

export type ParticleKind = (typeof PARTICLE)[keyof typeof PARTICLE];

type Look = {
  readonly color: number;
  readonly size: number;
  readonly alpha: number;
  /** Vida en segundos. */
  readonly ttl: number;
  /** Velocidad inicial en px/s: vertical y dispersión aleatoria en ambos ejes. */
  readonly vy: number;
  readonly spread: number;
  /** Aceleración vertical (px/s²) y freno (fracción de velocidad perdida por segundo). */
  readonly ay: number;
  readonly drag: number;
  /** Cuánto lo arrastra el viento (px/s por unidad de rumbo). */
  readonly wind: number;
};

/** Por PARTICLE: chispas que saltan y caen, humo que sube y deriva, copos de ceniza, polvo de cal, esporas, gotas, astillas de madera. */
const LOOKS: readonly Look[] = [
  { color: 0xffd060, size: 1, alpha: 1, ttl: 0.8, vy: -40, spread: 14, ay: 30, drag: 0.5, wind: 6 },
  { color: 0x5e5852, size: 3, alpha: 0.6, ttl: 2.6, vy: -14, spread: 4, ay: -2, drag: 0.2, wind: 10 },
  { color: 0x3a3532, size: 1, alpha: 0.9, ttl: 1.4, vy: -8, spread: 12, ay: 14, drag: 1, wind: 4 },
  { color: 0xf0ece0, size: 1, alpha: 0.9, ttl: 0.8, vy: -4, spread: 26, ay: 6, drag: 3, wind: 2 },
  { color: 0xd0a0ff, size: 1, alpha: 0.85, ttl: 2.4, vy: -9, spread: 7, ay: -1, drag: 0.3, wind: 5 },
  { color: 0xb8d4f0, size: 1, alpha: 0.95, ttl: 0.45, vy: -26, spread: 18, ay: 110, drag: 0.4, wind: 0 },
  { color: 0xdfac74, size: 2, alpha: 1, ttl: 0.55, vy: -34, spread: 30, ay: 140, drag: 0.6, wind: 0 },
];

export type Particles = {
  /** Lanza una partícula en (x, y) px de mundo con el viento horizontal `windX` (−1…1). */
  spawn(kind: ParticleKind, x: number, y: number, windX: number): void;
  update(deltaMs: number): void;
};

export function createParticles(scene: Phaser.Scene, size: number, depth: number): Particles {
  const rects: Phaser.GameObjects.Rectangle[] = [];
  for (let i = 0; i < size; i++)
    rects.push(scene.add.rectangle(0, 0, 1, 1, 0xffffff).setDepth(depth).setVisible(false));
  const x = new Float32Array(size);
  const y = new Float32Array(size);
  const vx = new Float32Array(size);
  const vy = new Float32Array(size);
  const life = new Float32Array(size);
  const kind = new Uint8Array(size);
  let next = 0;
  let live = 0;

  return {
    spawn(k, px, py, windX) {
      const look = LOOKS[k];
      const r = rects[next];
      if (look === undefined || r === undefined) return;
      const i = next;
      next = (next + 1) % size;
      if (life[i] === 0) live++;
      // Azar solo visual (como la lluvia): la sim no se entera.
      x[i] = px + (Math.random() - 0.5) * 6;
      y[i] = py + (Math.random() - 0.5) * 6;
      vx[i] = (Math.random() - 0.5) * 2 * look.spread + windX * look.wind;
      vy[i] = look.vy + (Math.random() - 0.5) * look.spread;
      life[i] = look.ttl;
      kind[i] = k;
      r.setSize(look.size, look.size).setFillStyle(look.color, look.alpha).setVisible(true);
    },
    update(deltaMs) {
      if (live === 0) return;
      const dt = deltaMs / 1000;
      for (let i = 0; i < size; i++) {
        const l = life[i] ?? 0;
        if (l === 0) continue;
        const r = rects[i];
        const look = LOOKS[kind[i] ?? 0];
        if (r === undefined || look === undefined) continue;
        const left = l - dt;
        if (left <= 0) {
          life[i] = 0;
          live--;
          r.setVisible(false);
          continue;
        }
        life[i] = left;
        const keep = Math.max(0, 1 - look.drag * dt);
        const nvx = (vx[i] ?? 0) * keep;
        const nvy = ((vy[i] ?? 0) + look.ay * dt) * keep;
        vx[i] = nvx;
        vy[i] = nvy;
        const nx = (x[i] ?? 0) + nvx * dt;
        const ny = (y[i] ?? 0) + nvy * dt;
        x[i] = nx;
        y[i] = ny;
        r.setPosition(Math.round(nx), Math.round(ny)).setAlpha((look.alpha * left) / look.ttl);
      }
    },
  };
}
