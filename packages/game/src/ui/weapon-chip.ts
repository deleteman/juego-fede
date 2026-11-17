// Selector del arma del kit: una etiqueta junto al botón contextual que rota por `combat.kit` al tocarla
// (o con la tecla Q). El arma elegida es estado de la UI y viaja en el comando; la sim decide si sirve.
import { CONTENT } from '@barbecho/content';
import type * as Phaser from 'phaser';
import type { App } from '../app';
import type { ButtonSpot } from './actions';

/** Separación en px base entre la etiqueta y el borde del botón. */
const GAP = 4;

export type WeaponChip = {
  /** Id de content del arma elegida. */
  readonly weapon: string;
  /** Toque en pantalla base; true si cayó sobre la etiqueta (y rotó el arma). */
  down(x: number, y: number): boolean;
  next(): void;
};

export function createWeaponChip(scene: Phaser.Scene, app: App, spot: ButtonSpot): WeaponChip {
  const kit = CONTENT.combat.kit;
  let index = 0;
  const text = scene.add
    .text(spot.x - spot.r - GAP, spot.y, '', {
      fontFamily: 'monospace',
      fontSize: '8px',
      color: '#efe6d8',
      backgroundColor: '#00000099',
    })
    .setOrigin(1, 0.5)
    .setPadding(3, 2);
  const show = (): void => {
    const key = CONTENT.weapons[kit[index] ?? '']?.nameKey;
    text.setText(key === undefined ? '' : app.t(key));
  };
  show();
  const chip: WeaponChip = {
    get weapon() {
      return kit[index] ?? '';
    },
    down(x, y) {
      if (!text.getBounds().contains(x, y)) return false;
      chip.next();
      return true;
    },
    next() {
      index = (index + 1) % Math.max(1, kit.length);
      show();
    },
  };
  return chip;
}
