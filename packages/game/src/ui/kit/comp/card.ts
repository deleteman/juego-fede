// Ficha (ADR 0006): título con icono, cuerpo que salta de línea y notas abajo. Sirve de ficha de pieza y de tooltip.
// Ancho fijo; el alto lo pide el contenido.
import type * as Phaser from 'phaser';
import { attach, fixed } from '../layout';
import { createIconLabel, createLabel, createPanel, type Widget } from '../prims';
import { stateStyle, type Surface, type UiState } from '../state';
import { SPACE, type LayerName } from '../theme';

export type Card = Widget & {
  set(frame: number | null, title: string, body: string, notes: string, state?: UiState): void;
};

export type CardOpts = { surface?: Surface; width: number; bodyLines?: number; noteLines?: number };

export function createCard(scene: Phaser.Scene, layer: LayerName, opts: CardOpts): Card {
  const surface = opts.surface ?? 'dark';
  const panel = createPanel(
    scene,
    layer,
    surface,
    { dir: 'col', pad: SPACE.l, gap: SPACE.m, w: fixed(opts.width) },
    [],
  );
  const title = createIconLabel(scene, layer, null, '', { maxLines: 1, text: 'title' });
  const body = createLabel(scene, layer, '', { maxLines: opts.bodyLines ?? 4 });
  const notes = createLabel(scene, layer, '', { maxLines: opts.noteLines ?? 3 });
  attach(panel.node, title.node);
  attach(panel.node, body.node);
  attach(panel.node, notes.node);
  let state: UiState = 'normal';
  const restyle = (): void => {
    const st = stateStyle(surface, state);
    panel.setState(state);
    title.style(st);
    title.label.style(st, 'note');
    body.style(st);
    notes.style(st, 'note');
  };
  return {
    node: panel.node,
    set(frame, t, b, n, st = 'normal') {
      title.icon.setFrame(frame);
      title.label.set(t);
      body.set(b);
      notes.set(n);
      state = st;
    },
    sync() {
      panel.sync();
      title.sync();
      body.sync();
      notes.sync();
      restyle();
    },
    setVisible(on) {
      panel.setVisible(on);
      title.setVisible(on);
      body.setVisible(on);
      notes.setVisible(on);
    },
  };
}
