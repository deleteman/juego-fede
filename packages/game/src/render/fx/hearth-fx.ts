// El hogar encendido (sim: hearth.ts; snapshot v15, `sites.hearth`): humo que sube de la chimenea y se tumba con el
// viento, y un brillo cálido en la ventana de la fachada. La luz que ven los zombies ya la pinta el shader de noche
// (es una luz de la sim); esto es lo diegético que la acompaña. Pools fijos: nada se crea por frame.
import { CONTENT } from '@barbecho/content';
import type { SnapshotFrame } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { TILE } from '../../app';
import { fxKey } from './combat-fx';
import { WIND_X } from './particles';

/** Texturas del Kenney Particle Pack (docs/particulas.md: humo que sube, luz); Preload las carga con `fxKey`. */
export const HEARTH_TEXTURES: readonly string[] = ['smoke_06', 'smoke_05', 'light_01'];
const PUFFS = ['smoke_06', 'smoke_05'] as const;

/** De la esquina de la casilla `chimney` a la boca de la chimenea del tejado (px), medido en la hoja. */
const CHIMNEY_DX = 7;
const CHIMNEY_DY = 4;
/** Bocanadas vivas a la vez por solar, y cada cuánto sale una (s). */
const PUFF_POOL = 16;
const PUFF_EVERY_S = 0.25;
/** Vida (s), subida (px/s), deriva por unidad de viento (px/s) y tamaño inicial y final (px). */
const PUFF_TTL = 3.2;
const PUFF_RISE = 9;
const PUFF_WIND = 9;
const PUFF_SIZE_0 = 10;
const PUFF_SIZE_1 = 30;
const PUFF_ALPHA = 0.85;
const PUFF_TINT = 0xe4e0d8;
/** Brillo de la ventana: tamaño (px), alfa base, cuánto parpadea y color. */
const GLOW_SIZE = 26;
const GLOW_ALPHA = 0.8;
const GLOW_FLICKER = 0.15;
const GLOW_TINT = 0xffa040;
/** Del borde superior izquierdo de la casilla `window` al centro del cristal de la fachada (px), medido en captura. */
const GLOW_DX = -2;
const GLOW_DY = -20;
/** Cuánto tarda en encenderse o apagarse el brillo (s): el fuego prende, no salta. */
const GLOW_FADE_S = 0.6;

export type HearthDepths = Readonly<{ smoke: number; glow: number }>;

export type HearthFx = {
  onSnapshot(frame: Readonly<SnapshotFrame>): void;
  update(deltaMs: number): void;
};

type SiteFx = {
  readonly chimneyX: number;
  readonly chimneyY: number;
  readonly puffs: Phaser.GameObjects.Image[];
  readonly age: Float32Array;
  readonly drift: Float32Array;
  readonly glow: Phaser.GameObjects.Image;
  next: number;
  debt: number;
  glowLevel: number;
};

export function createHearthFx(scene: Phaser.Scene, depths: HearthDepths): HearthFx {
  const sites: SiteFx[] = [];
  for (const id of CONTENT.siteOrder) {
    const d = CONTENT.sites[id];
    if (d === undefined) continue;
    const puffs: Phaser.GameObjects.Image[] = [];
    for (let j = 0; j < PUFF_POOL; j++) {
      const key = fxKey(PUFFS[j % PUFFS.length] ?? 'smoke_06');
      puffs.push(scene.add.image(0, 0, key).setDepth(depths.smoke).setTint(PUFF_TINT).setVisible(false));
    }
    // La ventana se dibuja encima de `window` (la casilla de suelo de fuera); GLOW_DX/DY llevan al centro del cristal.
    const [wx, wy] = d.window;
    const glow = scene.add
      .image(wx * TILE + GLOW_DX, wy * TILE + GLOW_DY, fxKey('light_01'))
      .setDepth(depths.glow)
      .setTint(GLOW_TINT)
      .setBlendMode('ADD')
      .setDisplaySize(GLOW_SIZE, GLOW_SIZE)
      .setVisible(false);
    sites.push({
      chimneyX: d.chimney[0] * TILE + CHIMNEY_DX,
      chimneyY: d.chimney[1] * TILE + CHIMNEY_DY,
      puffs,
      age: new Float32Array(PUFF_POOL).fill(PUFF_TTL),
      drift: new Float32Array(PUFF_POOL),
      glow,
      next: 0,
      debt: 0,
      glowLevel: 0,
    });
  }
  const lit = new Uint8Array(sites.length);
  const facade = new Uint8Array(sites.length).fill(1);
  let windX = 0;
  let clock = 0;

  const puff = (s: SiteFx): void => {
    const j = s.next;
    s.next = (s.next + 1) % PUFF_POOL;
    s.age[j] = 0;
    // Azar solo visual: cada bocanada sale un poco desplazada y deriva distinto.
    s.drift[j] = (Math.random() - 0.5) * 3;
    s.puffs[j]?.setPosition(s.chimneyX, s.chimneyY).setVisible(true);
  };

  return {
    onSnapshot(frame) {
      windX = WIND_X[frame.windDir] ?? 0;
      for (let k = 0; k < sites.length; k++) {
        lit[k] = k < frame.sites.count ? (frame.sites.hearth[k] ?? 0) : 0;
        // Con el jugador dentro la fachada se desvanece (house-view): la ventana no se ve, su brillo tampoco.
        facade[k] = frame.sites.inside === k ? 0 : 1;
      }
    },
    update(deltaMs) {
      const dt = deltaMs / 1000;
      clock += dt;
      for (let k = 0; k < sites.length; k++) {
        const s = sites[k];
        if (s === undefined) continue;
        const on = lit[k] === 1;
        if (on) {
          s.debt += dt / PUFF_EVERY_S;
          while (s.debt >= 1) {
            s.debt -= 1;
            puff(s);
          }
        }
        for (let j = 0; j < PUFF_POOL; j++) {
          const age = s.age[j] ?? PUFF_TTL;
          const img = s.puffs[j];
          if (img === undefined || age >= PUFF_TTL) continue;
          const next = age + dt;
          s.age[j] = next;
          if (next >= PUFF_TTL) {
            img.setVisible(false);
            continue;
          }
          const t = next / PUFF_TTL;
          // Sube y se va tumbando con el viento: la deriva crece con la edad.
          img.setPosition(
            s.chimneyX + (windX * PUFF_WIND * t + (s.drift[j] ?? 0)) * next,
            s.chimneyY - PUFF_RISE * next,
          );
          const size = PUFF_SIZE_0 + (PUFF_SIZE_1 - PUFF_SIZE_0) * t;
          img.setDisplaySize(size, size).setAlpha(PUFF_ALPHA * (t < 0.15 ? t / 0.15 : 1 - t));
        }
        const to = on && facade[k] === 1 ? 1 : 0;
        const step = dt / GLOW_FADE_S;
        s.glowLevel = s.glowLevel < to ? Math.min(to, s.glowLevel + step) : Math.max(to, s.glowLevel - step);
        if (s.glowLevel <= 0) {
          s.glow.setVisible(false);
          continue;
        }
        const flicker = 0.5 + 0.3 * Math.sin(clock * 7.3 + k) + 0.2 * Math.sin(clock * 13.1);
        s.glow.setVisible(true).setAlpha(s.glowLevel * GLOW_ALPHA * (1 - GLOW_FLICKER * flicker));
      }
    },
  };
}
