// Fila de lista (ADR 0006), la de las recetas: icono, nombre que se corta con «…» y, a la derecha, un chip (coste).
import type * as Phaser from 'phaser';
import { attach, fill, fixed, type Dim } from '../layout';
import { contains, createIcon, createLabel, createPanel, ICON_SIZE, type Widget } from '../prims';
import { stateStyle, type Surface, type UiState } from '../state';
import { SPACE, type LayerName } from '../theme';
import { createChip, type Chip } from './chip';

export type ListRow = Widget & {
  readonly chip: Chip;
  set(frame: number | null, name: string, state?: UiState): void;
  hit(x: number, y: number): boolean;
};

export function createListRow(scene: Phaser.Scene, layer: LayerName, surface: Surface, w: Dim = fill()): ListRow {
  const panel = createPanel(
    scene,
    layer,
    surface,
    { dir: 'row', pad: SPACE.s, gap: SPACE.m, align: 'center', w, h: fixed(ICON_SIZE + 2 * SPACE.s) },
    [],
  );
  const icon = createIcon(scene, layer);
  const name = createLabel(scene, layer, '', { maxLines: 1, w: fill() });
  const chip = createChip(scene, layer, surface);
  attach(panel.node, icon.node);
  attach(panel.node, name.node);
  attach(panel.node, chip.node);
  let state: UiState = 'normal';
  const restyle = (): void => {
    const st = stateStyle(surface, state);
    panel.setState(state);
    icon.style(st);
    name.style(st);
  };
  return {
    node: panel.node,
    chip,
    set(frame, n, st = 'normal') {
      icon.setFrame(frame);
      name.set(n);
      state = st;
      restyle();
    },
    hit(x, y) {
      return contains(panel.node, x, y);
    },
    sync() {
      panel.sync();
      icon.sync();
      name.sync();
      chip.sync();
      restyle();
    },
    setVisible(on) {
      panel.setVisible(on);
      icon.setVisible(on);
      name.setVisible(on);
      chip.setVisible(on);
    },
  };
}
