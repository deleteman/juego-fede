// El botón contextual cuando puede golpear: disco rojo con el icono del arma dentro, un aro rojo que late
// mientras dure, un destello blanco que se abre al aparecer el zombie al alcance y un fogonazo al pulsar.
// Solo dibuja: si hay a quién golpear lo dice `contextAction` (sim) a través de actions.ts.
import type * as Phaser from 'phaser';
import { SHEET_KEY } from '../render/sheet';
import type { ButtonSpot } from './actions';

const RED = 0xb8483a;
const PULSE_MS = 700;
const FLASH_MS = 320;
const HIT_MS = 110;
const ICON_SCALE = 2;

/** Avance (0…1) de un efecto de `ms` milisegundos que lleva `t`; 1 si terminó. */
export function phase(t: number, ms: number): number {
  return Math.max(0, Math.min(1, t / ms));
}

export type AttackCue = {
  /** Cambia el modo: `on` al haber a quién golpear. */
  set(on: boolean): void;
  /** El jugador pulsó el botón golpeando. */
  hit(): void;
  /** Cada frame, con el icono del arma elegida (frame de la hoja, o -1). */
  update(deltaMs: number, icon: number): void;
};

export function createAttackCue(scene: Phaser.Scene, spot: ButtonSpot): AttackCue {
  const pulse = scene.add.circle(spot.x, spot.y, spot.r).setStrokeStyle(2, RED, 1).setVisible(false);
  const flash = scene.add.circle(spot.x, spot.y, spot.r).setStrokeStyle(2, 0xffffff, 1).setVisible(false);
  const disc = scene.add.circle(spot.x, spot.y, spot.r, RED, 1).setStrokeStyle(1, 0xf4ecd8, 1).setVisible(false);
  const icon = scene.add.image(spot.x, spot.y, SHEET_KEY, 0).setScale(ICON_SCALE).setVisible(false);
  let on = false;
  let pulseT = 0;
  let flashT = FLASH_MS;
  let hitT = HIT_MS;
  let shown = -2;

  return {
    set(next) {
      if (next === on) return;
      on = next;
      disc.setVisible(on);
      pulse.setVisible(on);
      icon.setVisible(on && shown >= 0);
      if (on) {
        pulseT = 0;
        flashT = 0;
      } else flash.setVisible(false);
    },
    hit() {
      if (on) hitT = 0;
    },
    update(deltaMs, frame) {
      if (!on) return;
      if (frame !== shown) {
        shown = frame;
        icon.setVisible(frame >= 0);
        if (frame >= 0) icon.setFrame(frame);
      }
      pulseT = (pulseT + deltaMs) % PULSE_MS;
      const p = phase(pulseT, PULSE_MS);
      pulse.setScale(1 + 0.22 * p).setAlpha(0.9 * (1 - p));

      flashT += deltaMs;
      const f = phase(flashT, FLASH_MS);
      flash
        .setVisible(f < 1)
        .setScale(1 + 0.45 * f)
        .setAlpha(1 - f);

      hitT += deltaMs;
      const h = phase(hitT, HIT_MS);
      disc.setFillStyle(h < 1 ? 0xffffff : RED, 1).setScale(h < 1 ? 0.9 + 0.1 * h : 1);
      icon.setScale(ICON_SCALE * (h < 1 ? 0.9 : 1));
    },
  };
}
