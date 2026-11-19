// Apariencia de cada efecto de combate y de obra (textura del Kenney Particle Pack, tinte, tamaño, vida).

/** Las texturas son de 64 px y la forma ocupa del 50 al 80 %: escala = px deseados / ~45. */
export const PX = 1 / 45;

export type Look = {
  readonly tex: string;
  readonly tint: number;
  /** Tamaño al nacer y al morir, en px de la forma. */
  readonly from: number;
  readonly to: number;
  readonly alpha: number;
  /** Vida en segundos. */
  readonly ttl: number;
  readonly add: boolean;
  /** Deriva vertical en px/s (el polvo sube). */
  readonly vy: number;
};

export const LOOK = {
  spark: { tex: 'star_07', tint: 0xffe08a, from: 12, to: 6, alpha: 1, ttl: 0.3, add: true, vy: 0 },
  downDust: { tex: 'smoke_07', tint: 0x9a8a72, from: 12, to: 22, alpha: 0.8, ttl: 0.7, add: false, vy: -6 },
  scratch: { tex: 'scratch_01', tint: 0xc04a3a, from: 14, to: 14, alpha: 1, ttl: 0.6, add: false, vy: 0 },
  dodgeDust: { tex: 'smoke_03', tint: 0xb0a088, from: 10, to: 18, alpha: 0.7, ttl: 0.45, add: false, vy: -4 },
  pushDust: { tex: 'smoke_07', tint: 0xb0a088, from: 14, to: 28, alpha: 0.75, ttl: 0.6, add: false, vy: -5 },
  bite: { tex: 'star_09', tint: 0xe04030, from: 10, to: 20, alpha: 1, ttl: 0.25, add: true, vy: 0 },
  grab: { tex: 'smoke_03', tint: 0x7d8a6e, from: 8, to: 14, alpha: 0.6, ttl: 0.35, add: false, vy: 0 },
  stoneDust: { tex: 'smoke_03', tint: 0xb0a088, from: 5, to: 10, alpha: 0.7, ttl: 0.35, add: false, vy: -3 },
  blast: { tex: 'circle_03', tint: 0xffe6b0, from: 6, to: 40, alpha: 0.9, ttl: 0.35, add: true, vy: 0 },
  flash: { tex: 'star_09', tint: 0xffffff, from: 34, to: 16, alpha: 1, ttl: 0.4, add: true, vy: 0 },
  smoke: { tex: 'smoke_10', tint: 0xa8a49c, from: 12, to: 30, alpha: 0.8, ttl: 1.2, add: false, vy: -8 },
  chopArc: { tex: 'scratch_01', tint: 0xf4ecd8, from: 10, to: 12, alpha: 0.9, ttl: 0.18, add: true, vy: 0 },
  puff: { tex: 'smoke_10', tint: 0xe8e0cc, from: 14, to: 36, alpha: 0.95, ttl: 0.8, add: false, vy: -10 },
  puffHigh: { tex: 'smoke_07', tint: 0xd8cfb8, from: 12, to: 28, alpha: 0.85, ttl: 0.9, add: false, vy: -14 },
  // Silbido: tres anillos finos que se abren a distinto ritmo desde el jugador (docs/particulas.md).
  wave1: { tex: 'circle_02', tint: 0xffffff, from: 6, to: 56, alpha: 1, ttl: 0.55, add: false, vy: 0 },
  wave2: { tex: 'circle_02', tint: 0xffffff, from: 4, to: 40, alpha: 0.85, ttl: 0.75, add: false, vy: 0 },
  wave3: { tex: 'circle_02', tint: 0xffffff, from: 2, to: 24, alpha: 0.7, ttl: 0.95, add: false, vy: 0 },
  catch: { tex: 'star_09', tint: 0xffa040, from: 8, to: 22, alpha: 1, ttl: 0.35, add: true, vy: -6 },
  ashPuff: { tex: 'smoke_10', tint: 0x4a4440, from: 12, to: 30, alpha: 0.9, ttl: 1.4, add: false, vy: -10 },
  steam: { tex: 'smoke_07', tint: 0xe8eef2, from: 10, to: 26, alpha: 0.8, ttl: 1, add: false, vy: -14 },
  // Obra: polvo de cal y madera en cada martillazo; nube grande al terminar una etapa.
  hammerDust: { tex: 'smoke_03', tint: 0xd8ccb0, from: 6, to: 14, alpha: 0.8, ttl: 0.4, add: false, vy: -5 },
  raised: { tex: 'smoke_10', tint: 0xd8ccb0, from: 20, to: 56, alpha: 0.9, ttl: 1.1, add: false, vy: -8 },
} as const satisfies Record<string, Look>;
