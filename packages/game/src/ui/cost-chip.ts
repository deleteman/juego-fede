// Vista del chip de coste (modelo en ./cost): icono del objeto a su tamaño de hoja y «tienes/necesitas» al lado,
// en rojo si falta. Se crea una vez y se reutiliza (pool del menú, etiqueta del botón); nada se crea al cambiar.
import { CONTENT } from '@barbecho/content';
import type * as Phaser from 'phaser';
import { frameOf, SHEET_KEY } from '../render/sheet';
import { costText, isShort, type Cost } from './cost';

const ICON = 16;
const GAP = 1;

export type ChipPalette = { readonly ok: string; readonly short: string };
/** Sobre el panel claro del menú. */
export const ON_PANEL: ChipPalette = { ok: '#4a3220', short: '#a32a1a' };
/** Sobre la etiqueta oscura del botón. */
export const ON_DARK: ChipPalette = { ok: '#efe6d8', short: '#ff7a66' };

export type CostChip = {
  /** Ancho en píxeles base con el coste actual (0 si no hay). */
  readonly width: number;
  /** null lo oculta. */
  set(cost: Cost | null): void;
  /** Esquina izquierda en x, centro vertical en y. */
  place(x: number, y: number): void;
  setVisible(visible: boolean): void;
  setDepth(depth: number): void;
};

export function createCostChip(scene: Phaser.Scene, palette: ChipPalette): CostChip {
  const icon = scene.add.image(0, 0, SHEET_KEY, 0).setOrigin(0, 0.5);
  const text = scene.add
    .text(0, 0, '', { fontFamily: 'monospace', fontSize: '8px', color: palette.ok })
    .setOrigin(0, 0.5);
  let shown = false;
  let hasIcon = false;
  let width = 0;
  const show = (v: boolean): void => {
    icon.setVisible(v && hasIcon);
    text.setVisible(v);
  };
  show(false);

  return {
    get width() {
      return width;
    },
    set(cost) {
      shown = cost !== null;
      const ref = cost === null ? undefined : CONTENT.render.items[cost.item];
      hasIcon = ref !== undefined;
      show(shown);
      if (cost === null) {
        width = 0;
        return;
      }
      if (ref !== undefined) icon.setFrame(frameOf(ref));
      text.setText(costText(cost)).setColor(isShort(cost) ? palette.short : palette.ok);
      width = (ref === undefined ? 0 : ICON + GAP) + text.width;
    },
    place(x, y) {
      icon.setPosition(Math.round(x), Math.round(y));
      text.setPosition(Math.round(x + (hasIcon ? ICON + GAP : 0)), Math.round(y));
    },
    setVisible(v) {
      show(v && shown);
    },
    setDepth(d) {
      icon.setDepth(d);
      text.setDepth(d);
    },
  };
}
