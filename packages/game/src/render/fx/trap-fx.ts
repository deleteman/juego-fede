// Efectos en el sitio de las trampas (3.3a2), disparados por los eventos `trap.*` de la cola (trap-queue.ts):
// polvo al colocar y retirar, chispa al rearmar, anillo cuando un sensor siente, el gesto de cada actuador al
// dispararse (tajo, nube de cal, destello del foco, polvo del foso) y el arañazo en el zombie que cae. Pool fijo;
// lo que da luz (chispa, destello) va sobre la capa de noche.
import { CONTENT } from '@barbecho/content';
import type * as Phaser from 'phaser';
import { TILE } from '../../app';
import { fxKey } from './combat-fx';
import { LOOK, PX, type Look } from './combat-looks';
import { createParticles, PARTICLE, type Particles } from './particles';
import { TFX, type TrapEntry, type TrapQueue } from './trap-queue';

/** Texturas de estos efectos; Preload las carga con `fxKey`. */
export const TRAP_TEXTURES: readonly string[] = [
  'circle_02',
  'circle_03',
  'slash_03',
  'smoke_04',
  'smoke_06',
  'smoke_07',
  'smoke_10',
  'scratch_01',
  'star_07',
  'star_09',
];

const TRAP_LOOK = {
  // Un sensor que siente: anillo fino y cálido que se abre desde la pieza.
  sensed: { tex: 'circle_02', tint: 0xffe08a, from: 4, to: 20, alpha: 0.9, ttl: 0.45, add: false, vy: 0 },
  slash: { tex: 'slash_03', tint: 0xe8eef2, from: 18, to: 26, alpha: 1, ttl: 0.22, add: true, vy: 0 },
  lime: { tex: 'smoke_04', tint: 0xf4f0e2, from: 12, to: 40, alpha: 0.9, ttl: 1.2, add: false, vy: -4 },
  beam: { tex: 'star_09', tint: 0xfff2b0, from: 26, to: 12, alpha: 1, ttl: 0.35, add: true, vy: 0 },
  horn: { tex: 'circle_03', tint: 0xffffff, from: 4, to: 18, alpha: 0.7, ttl: 0.3, add: false, vy: 0 },
  // Sin carga: una voluta gris que sube de la batería.
  drained: { tex: 'smoke_06', tint: 0x6b6660, from: 6, to: 14, alpha: 0.8, ttl: 1.1, add: false, vy: -10 },
} as const satisfies Record<string, Look>;

const B = CONTENT.componentOrder.map((id) => CONTENT.components[id]?.behavior ?? '');
const POOL = 20;
const PARTICLES = 40;

export type TrapFx = {
  /** Vacía la cola: un efecto por evento, en la casilla que dice el evento. */
  drain(queue: TrapQueue): void;
  update(deltaMs: number): void;
};

export function createTrapFx(scene: Phaser.Scene, depth: number, litDepth: number): TrapFx {
  const imgs: Phaser.GameObjects.Image[] = [];
  for (let i = 0; i < POOL; i++) imgs.push(scene.add.image(0, 0, fxKey('star_07')).setVisible(false));
  const looks: (Look | null)[] = new Array<Look | null>(POOL).fill(null);
  const life = new Float32Array(POOL);
  let next = 0;
  let live = 0;
  const particles: Particles = createParticles(scene, PARTICLES, depth);
  const entry: TrapEntry = { fx: TFX.placed, kind: 0, tile: 0 };

  const show = (look: Look, x: number, y: number, lit: boolean): void => {
    const img = imgs[next];
    if (img === undefined) return;
    if (life[next] === 0) live++;
    looks[next] = look;
    life[next] = look.ttl;
    next = (next + 1) % POOL;
    img
      .setTexture(fxKey(look.tex))
      .setPosition(x, y)
      .setDepth(lit ? litDepth : depth)
      .setTint(look.tint)
      .setBlendMode(look.add ? 'ADD' : 'NORMAL')
      .setScale(look.from * PX)
      .setAlpha(look.alpha)
      .setVisible(true);
  };
  const burst = (kind: (typeof PARTICLE)[keyof typeof PARTICLE], x: number, y: number, n: number): void => {
    for (let k = 0; k < n; k++) particles.spawn(kind, x, y, 0);
  };

  const fired = (behavior: string, x: number, y: number): void => {
    switch (behavior) {
      case 'blade':
        show(TRAP_LOOK.slash, x, y - 2, false);
        burst(PARTICLE.spark, x, y - 2, 4);
        break;
      case 'lime-sprayer':
        show(TRAP_LOOK.lime, x, y - 4, false);
        burst(PARTICLE.spore, x, y - 4, 8);
        break;
      case 'spotlight':
        show(TRAP_LOOK.beam, x, y - 6, true);
        break;
      case 'speaker':
        show(TRAP_LOOK.horn, x + 4, y - 4, false);
        break;
      case 'pit':
        show(LOOK.downDust, x, y + 2, false);
        burst(PARTICLE.dust, x, y, 6);
        break;
      default:
        // Puertas lógicas y temporizador: su señal ya se ve en el nodo y el cable (trap-view).
        break;
    }
  };

  return {
    drain(queue) {
      const w = CONTENT.terrain.width;
      while (queue.pop(entry)) {
        const tx = entry.tile % w;
        const x = tx * TILE + TILE / 2;
        const y = ((entry.tile - tx) / w) * TILE + TILE / 2;
        switch (entry.fx) {
          case TFX.placed:
            show(LOOK.hammerDust, x, y + 4, false);
            burst(PARTICLE.dust, x, y + 4, 4);
            burst(PARTICLE.chip, x, y, 2);
            break;
          case TFX.removed:
            show(LOOK.stoneDust, x, y + 4, false);
            burst(PARTICLE.dust, x, y + 4, 5);
            break;
          case TFX.rearmed:
            show(LOOK.spark, x, y - 2, true);
            break;
          case TFX.sensed:
            show(TRAP_LOOK.sensed, x, y, false);
            break;
          case TFX.fired:
            fired(B[entry.kind] ?? '', x, y);
            break;
          case TFX.hit:
            show(LOOK.spark, x, y - 6, true);
            show(LOOK.downDust, x, y + 3, false);
            break;
          case TFX.killed:
            show(LOOK.scratch, x, y, false);
            show(LOOK.downDust, x, y + 3, false);
            burst(PARTICLE.dust, x, y, 6);
            break;
          case TFX.drained:
            show(TRAP_LOOK.drained, x, y - 4, false);
            break;
        }
      }
    },
    update(deltaMs) {
      particles.update(deltaMs);
      if (live === 0) return;
      const dt = deltaMs / 1000;
      for (let i = 0; i < POOL; i++) {
        const l = life[i] ?? 0;
        const look = looks[i];
        const img = imgs[i];
        if (l === 0 || look == null || img === undefined) continue;
        const left = l - dt;
        if (left <= 0) {
          life[i] = 0;
          live--;
          img.setVisible(false);
          continue;
        }
        life[i] = left;
        const k = 1 - left / look.ttl;
        img
          .setScale((look.from + (look.to - look.from) * k) * PX)
          .setAlpha(look.alpha * (1 - k * k))
          .setY(img.y + look.vy * dt);
      }
    },
  };
}
