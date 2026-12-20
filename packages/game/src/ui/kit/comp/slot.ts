// Ranura (ADR 0006), la de la mochila: un cuadrado con el icono del objeto y la cantidad abajo a la derecha. Vacía
// es un marco sin icono; elegida, con el marco resaltado; «falta» tiñe el marco. La cantidad no pisa el marco.
import type * as Phaser from 'phaser';
import { textWidth } from '../font';
import { UI_FONT } from '../font-metrics';
import { attach, fixed, layoutRoot } from '../layout';
import { contains, createIcon, createLabel, createPanel, ICON_SIZE, type Widget } from '../prims';
import { stateStyle, type UiState } from '../state';
import type { LayerName } from '../theme';

/** Lado de la ranura: icono más 3 px por lado, para que la cantidad pise solo la esquina. */
export const SLOT_SIZE = ICON_SIZE + 6;
/** Separación de la cantidad al borde derecho: marco (1) + sombra (1) + 1 de aire. */
const QTY_INSET = 3;

export type Slot = Widget & {
  set(frame: number | null, qty: number, state?: UiState): void;
  hit(x: number, y: number): boolean;
};

export function createSlot(scene: Phaser.Scene, layer: LayerName): Slot {
  const panel = createPanel(
    scene,
    layer,
    'dark',
    { pad: 0, w: fixed(SLOT_SIZE), h: fixed(SLOT_SIZE), align: 'center', justify: 'center' },
    [],
  );
  const icon = createIcon(scene, layer);
  attach(panel.node, icon.node);
  // La cantidad no ocupa sitio en la fila: es su propio árbol, pegado a la esquina inferior derecha.
  const qty = createLabel(scene, layer, '', { maxLines: 1, shadow: true });
  let state: UiState = 'normal';
  let qtyText = '';
  const restyle = (): void => {
    const st = stateStyle('dark', state);
    panel.setState(state);
    icon.style(st);
    // Siempre en el color de texto: el amarillo se pierde contra el marco de elegido y el rojo contra el de falta,
    // que ya marca el estado. Solo hereda la opacidad (apagada).
    qty.style(st.alpha < 1 ? stateStyle('dark', 'off') : stateStyle('dark', 'normal'));
  };
  return {
    node: panel.node,
    set(frame, n, st) {
      icon.setFrame(frame);
      qtyText = frame === null || n <= 1 ? '' : String(n);
      qty.set(qtyText);
      state = st ?? 'normal';
      restyle();
    },
    hit(x, y) {
      return contains(panel.node, x, y);
    },
    sync() {
      panel.sync();
      icon.sync();
      const n = panel.node;
      const w = textWidth(qtyText);
      layoutRoot(
        qty.node,
        n.x + n.width - w - QTY_INSET,
        n.y + n.height - UI_FONT.lineHeight - 1,
        w,
        UI_FONT.lineHeight,
      );
      qty.sync();
      restyle();
    },
    setVisible(on) {
      panel.setVisible(on);
      icon.setVisible(on);
      qty.setVisible(on);
    },
  };
}
