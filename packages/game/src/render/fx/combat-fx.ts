// Efectos de combate en el sitio, con texturas del Kenney Particle Pack (docs/particulas.md): el arco del
// arma al golpear y encima chispa (aturde), polvo (derriba) o arañazo (remata); polvo al esquivar y al
// soltarse de un agarrón; destello al morder. Al caer lo lanzado: la piedra levanta polvo; el petardo, onda,
// destello y humo, y deja en el suelo una marca chamuscada que se borra en un día de juego. Al talar: tajo y
// astillas en cada hachazo (y el árbol tiembla, tree-view.ts); al caer, un puff donde estaba. Zombies en llamas:
// fogonazo y chispas al prenderse; humo, ceniza y marca chamuscada al consumirse; vapor al apagarlos la lluvia.
// Los dispara la cola de eventos `combat.*` (combat-queue.ts); el vuelo, projectile-fx.ts.
// Pools fijos de imágenes creados al arrancar; al llenarse se reutiliza la más antigua.
import { CONTENT } from '@barbecho/content';
import type * as Phaser from 'phaser';
import { TILE } from '../../app';
import { AT_PLAYER, CFX, type CombatEntry, type CombatQueue } from './combat-queue';
import { createParticles, PARTICLE, type ParticleKind, type Particles } from './particles';
import type { PlayerFx } from './player-fx';
import type { ProjectileFx } from './projectile-fx';
import type { TreeView } from '../tree-view';

export const fxKey = (name: string): string => `fx:${name}`;

/** Texturas que usan los efectos de combate; Preload las carga con `fxKey`. */
export const COMBAT_TEXTURES: readonly string[] = [
  ...new Set([
    ...Object.values(CONTENT.render.weaponArcs),
    'star_07',
    'star_09',
    'smoke_03',
    'smoke_07',
    'smoke_10',
    'scratch_01',
    'circle_02',
    'circle_03',
    'scorch_01',
    'trace_01_rotated',
  ]),
];

const POOL = 24;
/** Marcas chamuscadas a la vez; la más vieja deja sitio a la nueva. */
const SCORCHES = 8;
/** Ticks que dura una marca: un día de juego; se desvanece en la segunda mitad. */
const SCORCH_TICKS = CONTENT.config.ticksPerDay;
const PARTICLES = 48;
/** Las texturas son de 64 px y la forma ocupa del 50 al 80 %: escala = px deseados / ~45. */
const PX = 1 / 45;

type Look = {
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

const LOOK = {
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
} as const satisfies Record<string, Look>;

/** Armas que se lanzan enteras (el petardo): al caer revientan y chamuscan. */
const BURSTS: readonly boolean[] = CONTENT.weaponOrder.map((id) => CONTENT.weapons[id]?.delivery === 'thrown');

/** Arco de un arma: la medialuna mira desde el jugador hacia lo golpeado. */
const arcLook = (tex: string): Look => ({
  tex,
  tint: 0xf4ecd8,
  from: 16,
  to: 20,
  alpha: 1,
  ttl: 0.18,
  add: true,
  vy: 0,
});
const ARCS: readonly (Look | null)[] = CONTENT.weaponOrder.map((id) => {
  const tex = CONTENT.render.weaponArcs[id];
  return tex === undefined ? null : arcLook(tex);
});

export type CombatFx = {
  /** Vacía la cola: un efecto por evento, en px de mundo; `px`,`py` es el jugador, que también reacciona. */
  drain(queue: CombatQueue, px: number, py: number, player: PlayerFx, flights: ProjectileFx, trees: TreeView): void;
  /** `tick` (fraccionario) envejece las marcas del suelo. */
  update(deltaMs: number, tick: number): void;
};

/** Hash estable de un tile para girar cada marca a su manera. */
const tileTurn = (tile: number): number => (((tile * 2654435761) >>> 0) % 628) / 100;

export function createCombatFx(scene: Phaser.Scene, depth: number, groundDepth: number): CombatFx {
  const imgs: Phaser.GameObjects.Image[] = [];
  for (let i = 0; i < POOL; i++) imgs.push(scene.add.image(0, 0, fxKey('star_07')).setDepth(depth).setVisible(false));
  const looks: (Look | null)[] = new Array<Look | null>(POOL).fill(null);
  const life = new Float32Array(POOL);
  let next = 0;
  let live = 0;
  const particles: Particles = createParticles(scene, PARTICLES, depth);
  const entry: CombatEntry = { kind: CFX.stunned, weapon: 0, tile: AT_PLAYER };
  const scorches: Phaser.GameObjects.Image[] = [];
  for (let i = 0; i < SCORCHES; i++)
    scorches.push(
      scene.add
        .image(0, 0, fxKey('scorch_01'))
        .setDepth(groundDepth)
        .setTint(0x2a2218)
        .setScale(20 * PX)
        .setVisible(false),
    );
  const born = new Float64Array(SCORCHES).fill(-1);
  let nextScorch = 0;
  let nowTick = 0;
  const spot = { x: 0, y: 0 };

  const show = (look: Look, x: number, y: number, rotation: number): void => {
    const img = imgs[next];
    if (img === undefined) return;
    if (life[next] === 0) live++;
    looks[next] = look;
    life[next] = look.ttl;
    next = (next + 1) % POOL;
    img
      .setTexture(fxKey(look.tex))
      .setPosition(x, y)
      .setRotation(rotation)
      .setTint(look.tint)
      .setBlendMode(look.add ? 'ADD' : 'NORMAL')
      .setScale(look.from * PX)
      .setAlpha(look.alpha)
      .setVisible(true);
  };
  const dust = (x: number, y: number, n: number): void => {
    for (let k = 0; k < n; k++) particles.spawn(PARTICLE.dust, x, y + 3, 0);
  };
  const burst = (kind: ParticleKind, x: number, y: number, n: number): void => {
    for (let k = 0; k < n; k++) particles.spawn(kind, x, y, 0);
  };
  const scorch = (x: number, y: number, tile: number): void => {
    const mark = scorches[nextScorch];
    if (mark !== undefined) mark.setPosition(x, y).setRotation(tileTurn(tile)).setAlpha(0.7).setVisible(true);
    born[nextScorch] = nowTick;
    nextScorch = (nextScorch + 1) % SCORCHES;
  };
  const chips = (x: number, y: number, n: number): void => {
    for (let k = 0; k < n; k++) particles.spawn(PARTICLE.chip, x, y, 0);
  };

  return {
    drain(queue, px, py, player, flights, trees) {
      while (queue.pop(entry)) {
        const w = CONTENT.terrain.width;
        const tx = entry.tile % w;
        let x = entry.tile === AT_PLAYER ? px : tx * TILE + TILE / 2;
        let y = entry.tile === AT_PLAYER ? py : ((entry.tile - tx) / w) * TILE + TILE / 2;
        switch (entry.kind) {
          case CFX.stunned:
          case CFX.downed:
          case CFX.killed: {
            const arc = ARCS[entry.weapon];
            if (arc != null) show(arc, (x + px) / 2, (y + py) / 2, Math.atan2(y - py, x - px));
            if (entry.kind === CFX.stunned) show(LOOK.spark, x, y - 6, 0);
            else if (entry.kind === CFX.downed) {
              show(LOOK.downDust, x, y + 3, 0);
              dust(x, y, 6);
            } else {
              show(LOOK.scratch, x, y, 0);
              show(LOOK.downDust, x, y + 3, 0);
            }
            break;
          }
          case CFX.dodged:
            show(LOOK.dodgeDust, x, y + 5, 0);
            dust(x, y + 2, 4);
            break;
          case CFX.grabbed:
            show(LOOK.grab, (x + px) / 2, (y + py) / 2, 0);
            break;
          case CFX.released:
            player.react(entry.kind);
            show(LOOK.pushDust, x, y + 4, 0);
            dust(x, y + 2, 8);
            break;
          case CFX.landed:
            if (flights.landing(entry.tile, spot)) {
              x = spot.x;
              y = spot.y;
            }
            if (BURSTS[entry.weapon] ?? false) {
              show(LOOK.blast, x, y, 0);
              show(LOOK.flash, x, y - 2, 0);
              show(LOOK.smoke, x, y - 4, 0);
              dust(x, y, 6);
              scorch(x, y, entry.tile);
            } else {
              show(LOOK.stoneDust, x, y + 2, 0);
              dust(x, y, 2);
            }
            break;
          case CFX.chopped:
            // Hachazo: tajo en el tronco, astillas que saltan y el árbol tiembla.
            trees.shake(entry.tile);
            show(LOOK.chopArc, x, y, Math.atan2(y - py, x - px));
            chips(x, y, 5);
            break;
          case CFX.felled:
            // Cae sin animación: un puff donde estaba (base y copa) y astillas; en su sitio queda la leña.
            show(LOOK.puff, x, y, 0);
            show(LOOK.puffHigh, x, y - TILE, 0);
            chips(x, y, 8);
            dust(x, y, 6);
            break;
          case CFX.whistled:
            show(LOOK.wave1, x, y - 6, 0);
            show(LOOK.wave2, x, y - 6, 0);
            show(LOOK.wave3, x, y - 6, 0);
            break;
          case CFX.ignited:
            show(LOOK.catch, x, y - 4, 0);
            burst(PARTICLE.spark, x, y - 4, 8);
            break;
          case CFX.burned:
            show(LOOK.ashPuff, x, y - 2, 0);
            burst(PARTICLE.ash, x, y, 10);
            burst(PARTICLE.spark, x, y - 2, 6);
            scorch(x, y + 4, entry.tile);
            break;
          case CFX.doused:
            show(LOOK.steam, x, y - 6, 0);
            burst(PARTICLE.droplet, x, y - 4, 6);
            break;
          case CFX.bitten:
            player.react(entry.kind);
            show(LOOK.bite, px, py - 3, 0);
            break;
        }
      }
    },
    update(deltaMs, tick) {
      nowTick = tick;
      for (let i = 0; i < SCORCHES; i++) {
        const b = born[i] ?? -1;
        if (b < 0) continue;
        const age = (tick - b) / SCORCH_TICKS;
        if (age >= 1) {
          born[i] = -1;
          scorches[i]?.setVisible(false);
        } else if (age > 0.5) scorches[i]?.setAlpha(0.7 * (1 - age) * 2);
      }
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
