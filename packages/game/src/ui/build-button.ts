// Botón de montar trampas: propio, fijo a la derecha junto al de silbar y fuera del selector de herramientas (tecla B).
// Abre y cierra el modo montar; abierto se queda encendido para que se vea que los toques van a montar.
import { CONTENT } from '@barbecho/content';
import type * as Phaser from 'phaser';
import { frameOf, SHEET_KEY } from '../render/sheet';

export type BuildSpot = { readonly x: number; readonly y: number; readonly r: number };

export type BuildButton = {
  /** Toque en pantalla base; true si cayó sobre el botón. */
  hit(x: number, y: number): boolean;
  /** Pinta el estado del modo. */
  set(open: boolean): void;
};

export function createBuildButton(scene: Phaser.Scene, spot: BuildSpot): BuildButton {
  const button = scene.add.circle(spot.x, spot.y, spot.r, 0xffffff, 0.15);
  const icon = scene.add.image(spot.x, spot.y, SHEET_KEY, frameOf(CONTENT.render.ui.build));
  let shown = false;
  return {
    hit(x, y) {
      return Math.hypot(x - spot.x, y - spot.y) <= spot.r;
    },
    set(open) {
      if (open === shown) return;
      shown = open;
      button.setFillStyle(open ? 0xffd25a : 0xffffff, open ? 0.55 : 0.15);
      scene.tweens.killTweensOf(icon);
      icon.setScale(1.3);
      scene.tweens.add({ targets: icon, scale: 1, duration: 140, ease: 'Back.easeOut' });
    },
  };
}
