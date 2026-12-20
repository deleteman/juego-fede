// Chip (ADR 0006): un panel pequeño con icono y texto corto. El de coste es un caso de este: «🪵 1», en el color de
// texto si alcanza y en el de falta si no.
import type * as Phaser from 'phaser';
import { attach } from '../layout';
import { createIconLabel, createPanel, type Widget } from '../prims';
import type { Surface, UiState } from '../state';
import { stateStyle } from '../state';
import { SPACE, type LayerName } from '../theme';

export type Chip = Widget & { set(frame: number | null, text: string, state?: UiState): void };

export function createChip(scene: Phaser.Scene, layer: LayerName, surface: Surface = 'dark'): Chip {
  const panel = createPanel(scene, layer, surface, { pad: SPACE.s }, []);
  const content = createIconLabel(scene, layer, null, '', { maxLines: 1 });
  attach(panel.node, content.node);
  let state: UiState = 'normal';
  const restyle = (): void => {
    panel.setState(state);
    content.style(stateStyle(surface, state));
  };
  return {
    node: panel.node,
    set(frame, text, st = 'normal') {
      content.icon.setFrame(frame);
      content.label.set(text);
      state = st;
      restyle();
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
