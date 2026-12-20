// Botón (ADR 0006): de icono (cuadrado) o con texto, con los cinco estados del tema. El toque lo decide el enrutador
// con `hit`; el botón solo cambia de aspecto.
import type * as Phaser from 'phaser';
import { attach, FIT, fixed, type Dim } from '../layout';
import { contains, createIconLabel, createPanel, ICON_SIZE, type Widget } from '../prims';
import { stateStyle, type Surface, type UiState } from '../state';
import { SPACE, type LayerName } from '../theme';

export type Button = Widget & {
  readonly state: UiState;
  setState(state: UiState): void;
  set(frame: number | null, text: string): void;
  hit(x: number, y: number): boolean;
};

export type ButtonOpts = { surface?: Surface; w?: Dim; frame?: number | null; text?: string; pad?: number };

/** Lado de un botón de icono: el icono y el relleno medio. */
export const ICON_BUTTON = ICON_SIZE + 2 * SPACE.m;

export function createButton(scene: Phaser.Scene, layer: LayerName, opts: ButtonOpts = {}): Button {
  const surface = opts.surface ?? 'dark';
  const text = opts.text ?? '';
  const iconOnly = text === '';
  const panel = createPanel(
    scene,
    layer,
    surface,
    iconOnly
      ? { w: fixed(ICON_BUTTON), h: fixed(ICON_BUTTON), align: 'center', justify: 'center' }
      : { w: opts.w ?? FIT, h: fixed(ICON_BUTTON), align: 'center', justify: 'center', pad: opts.pad ?? SPACE.m },
    [],
  );
  const content = createIconLabel(scene, layer, opts.frame ?? null, text, { maxLines: 1 });
  attach(panel.node, content.node);
  let state: UiState = 'normal';
  const restyle = (): void => {
    panel.setState(state);
    content.style(stateStyle(surface, state));
  };
  return {
    node: panel.node,
    get state() {
      return state;
    },
    setState(st) {
      if (st === state) return;
      state = st;
      restyle();
    },
    set(frame, t) {
      content.icon.setFrame(frame);
      content.label.set(t);
    },
    hit(x, y) {
      return contains(panel.node, x, y);
    },
    sync() {
      panel.sync();
      content.sync();
      restyle();
    },
    setVisible(on) {
      panel.setVisible(on);
      content.setVisible(on);
    },
  };
}
