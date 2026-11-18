// Botón de silbar: fijo a la derecha, encima del botón contextual y fuera del selector de herramientas. Silba
// con cualquier cosa en la mano y a cualquier hora (tecla F). Solo despacha el comando; si la sim lo acepta
// (no agarrado, despierto) el silbido sale como evento y World dibuja las ondas.
import { CONTENT } from '@barbecho/content';
import type * as Phaser from 'phaser';
import type { App } from '../app';
import { frameOf, SHEET_KEY } from '../render/sheet';

export type WhistleSpot = { readonly x: number; readonly y: number; readonly r: number };

export type WhistleButton = {
  /** Toque en pantalla base; true si cayó sobre el botón (y silbó). */
  down(x: number, y: number): boolean;
  up(): void;
  press(): void;
};

export function createWhistleButton(scene: Phaser.Scene, app: App, spot: WhistleSpot): WhistleButton {
  const button = scene.add.circle(spot.x, spot.y, spot.r, 0xffffff, 0.15);
  const icon = scene.add.image(spot.x, spot.y, SHEET_KEY, frameOf(CONTENT.render.ui.whistle));
  const whistle: WhistleButton = {
    down(x, y) {
      if (Math.hypot(x - spot.x, y - spot.y) > spot.r) return false;
      button.setFillStyle(0xffffff, 0.35);
      whistle.press();
      return true;
    },
    up() {
      button.setFillStyle(0xffffff, 0.15);
    },
    press() {
      app.client.send({ type: 'whistle' });
      // Saltito del icono; la tween la gestiona y la libera Phaser.
      scene.tweens.killTweensOf(icon);
      icon.setScale(1.4);
      scene.tweens.add({ targets: icon, scale: 1, duration: 140, ease: 'Back.easeOut' });
    },
  };
  return whistle;
}
