// Selector del arma del kit, junto al botón contextual: el icono del arma (content render.weaponIcons) sobre
// un cuadro de inventario, con su nombre pequeño debajo. Rota por `combat.kit` al tocarlo (o con la tecla Q)
// y da un saltito al cambiar. El arma elegida es estado de la UI y viaja en el comando; la sim decide si sirve.
import { CONTENT } from '@barbecho/content';
import type * as Phaser from 'phaser';
import type { App } from '../app';
import { frameOf, SHEET_KEY } from '../render/sheet';
import type { ButtonSpot } from './actions';

/** Separación en px base entre el cuadro y el borde del botón (deja sitio al aro del modo golpe). */
const GAP = 12;
/** Icono a escala entera ×2 (32 px) dentro de un cuadro de 9-slice algo mayor, con margen. */
const SCALE = 2;
const SIZE = 40;
const SLICE = 4;

export type WeaponChip = {
  /** Id de content del arma elegida. */
  readonly weapon: string;
  /** Frame de la hoja con el icono del arma elegida (para el botón al golpear). */
  readonly icon: number;
  /** Toque en pantalla base; true si cayó sobre el selector (y rotó el arma). */
  down(x: number, y: number): boolean;
  next(): void;
};

/** Frame del icono de un arma, o -1 si content no le da ninguno. */
export function weaponIcon(id: string): number {
  const ref = CONTENT.render.weaponIcons[id];
  return ref === undefined ? -1 : frameOf(ref);
}

export function createWeaponChip(scene: Phaser.Scene, app: App, spot: ButtonSpot): WeaponChip {
  const kit = CONTENT.combat.kit;
  const icons = kit.map(weaponIcon);
  let index = 0;
  const cx = spot.x - spot.r - GAP - SIZE / 2;
  const cy = spot.y - 4;
  const slot = scene.add.nineslice(
    cx,
    cy,
    SHEET_KEY,
    frameOf(CONTENT.render.ui.slot),
    SIZE,
    SIZE,
    SLICE,
    SLICE,
    SLICE,
    SLICE,
  );
  const icon = scene.add.image(cx, cy, SHEET_KEY, 0).setScale(SCALE);
  const name = scene.add
    .text(cx, cy + SIZE / 2 + 1, '', {
      fontFamily: 'monospace',
      fontSize: '8px',
      color: '#efe6d8',
      backgroundColor: '#00000099',
    })
    .setOrigin(0.5, 0)
    .setPadding(2, 1);
  const show = (): void => {
    const frame = icons[index] ?? -1;
    icon.setVisible(frame >= 0);
    if (frame >= 0) icon.setFrame(frame);
    const key = CONTENT.weapons[kit[index] ?? '']?.nameKey;
    name.setText(key === undefined ? '' : app.t(key));
  };
  show();
  const chip: WeaponChip = {
    get weapon() {
      return kit[index] ?? '';
    },
    get icon() {
      return icons[index] ?? -1;
    },
    down(x, y) {
      if (!slot.getBounds().contains(x, y) && !name.getBounds().contains(x, y)) return false;
      chip.next();
      return true;
    },
    next() {
      index = (index + 1) % Math.max(1, kit.length);
      show();
      // Saltito al cambiar: el icono crece y vuelve; la tween la gestiona y la libera Phaser.
      scene.tweens.killTweensOf(icon);
      icon.setScale(SCALE * 1.35);
      scene.tweens.add({ targets: icon, scale: SCALE, duration: 140, ease: 'Back.easeOut' });
    },
  };
  return chip;
}
