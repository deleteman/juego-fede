// Franja (ADR 0006): una fila de botones de icono con desplazamiento («/» en los extremos, apagadas si no hay más).
// Los botones se crean una vez, tantos como caben en el ancho; los datos van en arrays tipados y se pintan al cambiar.
// Tras cambiar algo, el dueño recoloca (`layoutRoot`) y, si recalculó, llama a `sync`.
import type * as Phaser from 'phaser';
import { attach, fixed } from '../layout';
import { createPanel, show, type Widget } from '../prims';
import { createPool, type Pool } from '../pool';
import { UI_STATES, type UiState } from '../state';
import { SPACE, type LayerName } from '../theme';
import { createButton, ICON_BUTTON, type Button } from './button';

export const STRIP_PREV = -2;
export const STRIP_NEXT = -3;
export const STRIP_NONE = -1;

export type Strip = Widget & {
  /** Botones a la vista. */
  readonly view: number;
  readonly first: number;
  setCount(n: number): void;
  setItem(i: number, frame: number, state?: UiState): void;
  scroll(delta: number): void;
  /** Índice del objeto tocado, o STRIP_PREV, STRIP_NEXT, STRIP_NONE. */
  hit(x: number, y: number): number;
};

export type StripOpts = { width: number; maxItems: number };

/** Ancho de cada flecha: media ranura, que se toca bien sin quitarle sitio a los objetos. */
const ARROW_W = ICON_BUTTON / 2;

/** Cuántos botones de objeto caben en `width` con las dos flechas. */
export function stripView(width: number): number {
  const inner = width - 2 * SPACE.s - 2 * (ARROW_W + SPACE.s);
  return Math.max(0, Math.floor((inner + SPACE.s) / (ICON_BUTTON + SPACE.s)));
}

export function createStrip(scene: Phaser.Scene, layer: LayerName, opts: StripOpts): Strip {
  const view = stripView(opts.width);
  const panel = createPanel(
    scene,
    layer,
    'dark',
    { dir: 'row', pad: SPACE.s, gap: SPACE.s, align: 'center', w: fixed(opts.width) },
    [],
  );
  const prev = createButton(scene, layer, { text: '«', w: fixed(ARROW_W), pad: SPACE.s });
  attach(panel.node, prev.node);
  const buttons: Pool<Button> = createPool(
    view,
    () => {
      const b = createButton(scene, layer);
      attach(panel.node, b.node);
      return b;
    },
    (b, on) => show(b, on),
  );
  const next = createButton(scene, layer, { text: '»', w: fixed(ARROW_W), pad: SPACE.s });
  attach(panel.node, next.node);
  const frame = new Int32Array(opts.maxItems);
  const state = new Uint8Array(opts.maxItems);
  const shown = new Int16Array(view).fill(STRIP_NONE);
  let count = 0;
  let first = 0;
  let visible = true;
  const syncOne = (b: Button): void => b.sync();
  const showOne = (b: Button): void => b.setVisible(true);
  const hideOne = (b: Button): void => b.setVisible(false);

  const paint = (): void => {
    buttons.releaseAll();
    shown.fill(STRIP_NONE);
    for (let k = 0; k < view && first + k < count; k++) {
      const b = buttons.acquire();
      if (b === null) break;
      const i = first + k;
      b.set(frame[i] ?? 0, '');
      b.setState(UI_STATES[state[i] ?? 0] ?? 'normal');
      shown[k] = i;
    }
    if (!visible) buttons.forEachActive(hideOne);
    prev.setState(first > 0 ? 'normal' : 'off');
    next.setState(first + view < count ? 'normal' : 'off');
  };

  return {
    node: panel.node,
    view,
    get first() {
      return first;
    },
    setCount(n) {
      count = Math.min(n, opts.maxItems);
      first = Math.max(0, Math.min(first, count - view));
      paint();
    },
    setItem(i, f, st = 'normal') {
      if (i < 0 || i >= opts.maxItems) return;
      frame[i] = f;
      state[i] = UI_STATES.indexOf(st);
      paint();
    },
    scroll(delta) {
      const to = Math.max(0, Math.min(first + delta, count - view));
      if (to === first) return;
      first = to;
      paint();
    },
    hit(x, y) {
      if (prev.hit(x, y)) return STRIP_PREV;
      if (next.hit(x, y)) return STRIP_NEXT;
      let out = STRIP_NONE;
      buttons.forEachActive((b, k) => {
        if (b.hit(x, y)) out = shown[k] ?? STRIP_NONE;
      });
      return out;
    },
    sync() {
      panel.sync();
      prev.sync();
      next.sync();
      buttons.forEachActive(syncOne);
    },
    setVisible(on) {
      visible = on;
      panel.setVisible(on);
      prev.setVisible(on);
      next.setVisible(on);
      buttons.forEachActive(on ? showOne : hideOne);
    },
  };
}
