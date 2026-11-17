// El botón contextual en los verbos críticos. Golpear: disco rojo con el icono del arma dentro y un aro que late.
// Soltarse de un agarrón: disco ámbar con la mano dentro y un aro que late más deprisa (urge tocar).
// En los dos, un destello blanco que se abre al entrar en el modo y un fogonazo en cada toque.
// Solo dibuja: qué verbo toca lo dice `contextAction` (sim) a través de actions.ts.
import type * as Phaser from 'phaser';
import { SHEET_KEY } from '../render/sheet';
import type { ButtonSpot } from './actions';

/** Verbo crítico que muestra el botón; `none` = el botón normal. */
export const CUE = { none: 0, attack: 1, struggle: 2 } as const;
export type CueMode = (typeof CUE)[keyof typeof CUE];

/** Color del disco y del aro, y periodo del latido, por modo. */
const LOOK: Readonly<Record<CueMode, { color: number; pulseMs: number }>> = {
  [CUE.none]: { color: 0xb8483a, pulseMs: 700 },
  [CUE.attack]: { color: 0xb8483a, pulseMs: 700 },
  [CUE.struggle]: { color: 0xd98a1f, pulseMs: 380 },
};
const FLASH_MS = 320;
const HIT_MS = 110;
const ICON_SCALE = 2;

/** Avance (0…1) de un efecto de `ms` milisegundos que lleva `t`; 1 si terminó. */
export function phase(t: number, ms: number): number {
  return Math.max(0, Math.min(1, t / ms));
}

export type AttackCue = {
  /** Cambia el modo: golpear al haber a quién, soltarse si lo tienen agarrado. */
  set(mode: CueMode): void;
  /** El jugador pulsó el botón en un verbo crítico. */
  hit(): void;
  /** Cada frame, con el icono que va en el disco (frame de la hoja, o -1). */
  update(deltaMs: number, icon: number): void;
};

export function createAttackCue(scene: Phaser.Scene, spot: ButtonSpot): AttackCue {
  const pulse = scene.add.circle(spot.x, spot.y, spot.r).setStrokeStyle(2, LOOK[CUE.attack].color, 1).setVisible(false);
  const flash = scene.add.circle(spot.x, spot.y, spot.r).setStrokeStyle(2, 0xffffff, 1).setVisible(false);
  const disc = scene.add
    .circle(spot.x, spot.y, spot.r, LOOK[CUE.attack].color, 1)
    .setStrokeStyle(1, 0xf4ecd8, 1)
    .setVisible(false);
  const icon = scene.add.image(spot.x, spot.y, SHEET_KEY, 0).setScale(ICON_SCALE).setVisible(false);
  let mode: CueMode = CUE.none;
  let look = LOOK[CUE.none];
  let pulseT = 0;
  let flashT = FLASH_MS;
  let hitT = HIT_MS;
  let shown = -2;

  return {
    set(next) {
      if (next === mode) return;
      mode = next;
      look = LOOK[mode];
      const on = mode !== CUE.none;
      pulse.setStrokeStyle(2, look.color, 1);
      disc.setVisible(on);
      pulse.setVisible(on);
      icon.setVisible(on && shown >= 0);
      if (on) {
        pulseT = 0;
        flashT = 0;
      } else flash.setVisible(false);
    },
    hit() {
      if (mode !== CUE.none) hitT = 0;
    },
    update(deltaMs, frame) {
      if (mode === CUE.none) return;
      if (frame !== shown) {
        shown = frame;
        icon.setVisible(frame >= 0);
        if (frame >= 0) icon.setFrame(frame);
      }
      pulseT = (pulseT + deltaMs) % look.pulseMs;
      const p = phase(pulseT, look.pulseMs);
      pulse.setScale(1 + 0.22 * p).setAlpha(0.9 * (1 - p));

      flashT += deltaMs;
      const f = phase(flashT, FLASH_MS);
      flash
        .setVisible(f < 1)
        .setScale(1 + 0.45 * f)
        .setAlpha(1 - f);

      hitT += deltaMs;
      const h = phase(hitT, HIT_MS);
      disc.setFillStyle(h < 1 ? 0xffffff : look.color, 1).setScale(h < 1 ? 0.9 + 0.1 * h : 1);
      icon.setScale(ICON_SCALE * (h < 1 ? 0.9 : 1));
    },
  };
}
