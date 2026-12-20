// Primitivas del kit (ADR 0006): Panel (9-slice), Label (texto bitmap), Icon (frame de la hoja) e IconLabel. Cada una
// tiene su nodo de layout; `sync()` copia la salida del layout a Phaser y solo hay que llamarlo cuando `layoutRoot`
// recalculó. Ninguna escribe colores, tamaños ni profundidades: salen del tema y del estado.
import type * as Phaser from 'phaser';
import { SHEET_KEY } from '../../render/sheet';
import { BODY, TITLE } from './font';
import { UI_FONT } from './font-metrics';
import { box, fill, FIT, fixed, setHidden, setText, textBox, type BoxOpts, type LayoutNode } from './layout';
import { PANEL_SLICE, panelKey } from './panel-texture';
import { stateStyle, type StateStyle, type Surface, type UiState } from './state';
import { COLOR, LAYER, SPACE, TEXT, type LayerName, type TextStyleName } from './theme';

export const ICON_SIZE = 16;

export type Widget = {
  readonly node: LayoutNode;
  sync(): void;
  /** Muestra u oculta los objetos de Phaser; para que deje de ocupar sitio, `show()`. */
  setVisible(on: boolean): void;
};

/** Muestra u oculta un widget y su hueco en el layout. */
export function show(w: Widget, on: boolean): void {
  setHidden(w.node, !on);
  w.setVisible(on);
}

/** El punto cae dentro de la caja colocada (y visible) del nodo. */
export function contains(n: LayoutNode, x: number, y: number): boolean {
  if (n.hidden) return false;
  for (let p = n.parent; p; p = p.parent) if (p.hidden) return false;
  return x >= n.x && y >= n.y && x < n.x + n.width && y < n.y + n.height;
}

export type Panel = Widget & {
  readonly surface: Surface;
  setState(state: UiState): void;
};

export function createPanel(
  scene: Phaser.Scene,
  layer: LayerName,
  surface: Surface,
  opts: BoxOpts,
  children: LayoutNode[],
): Panel {
  const node = box({ pad: SPACE.m, ...opts }, children);
  const min = PANEL_SLICE * 2;
  const nine = scene.add
    .nineslice(
      0,
      0,
      panelKey(surface, 'plain'),
      undefined,
      min,
      min,
      PANEL_SLICE,
      PANEL_SLICE,
      PANEL_SLICE,
      PANEL_SLICE,
    )
    .setOrigin(0, 0)
    .setDepth(LAYER[layer]);
  let visible = true;
  // Apagado no transparenta el fondo: sobre el mapa el texto dejaría de leerse; solo se apaga el contenido.
  const apply = (): void => {
    nine.setVisible(visible && node.width >= min && node.height >= min);
  };
  return {
    node,
    surface,
    setState(state) {
      const st = stateStyle(surface, state);
      nine.setTexture(panelKey(surface, st.rim));
      apply();
    },
    sync() {
      nine.setPosition(node.x, node.y);
      if (node.width >= min && node.height >= min) nine.setSize(node.width, node.height);
      apply();
    },
    setVisible(on) {
      visible = on;
      apply();
    },
  };
}

export type Label = Widget & {
  set(value: string): void;
  style(st: StateStyle, tint?: 'text' | 'note'): void;
};

export function createLabel(
  scene: Phaser.Scene,
  layer: LayerName,
  value: string,
  opts: BoxOpts & { maxLines?: number; text?: TextStyleName; shadow?: boolean } = {},
): Label {
  const kind = opts.text ?? 'body';
  const node = textBox(value, kind === 'title' ? TITLE : BODY, opts);
  const bt = scene.add
    .bitmapText(0, 0, TEXT[kind].font, '', UI_FONT.lineHeight)
    .setLineSpacing(0)
    .setDepth(LAYER[layer]);
  // Sombra de 1 px: para el texto que va encima de un icono (cantidades), que si no se pierde en sus colores.
  if (opts.shadow === true) bt.setDropShadow(1, 1, COLOR.dark, 1);
  let shown = '';
  let dy = 0;
  setHidden(node, value === '');
  return {
    node,
    set(v) {
      setText(node, v);
      setHidden(node, v === ''); // un texto vacío no ocupa sitio ni hueco
    },
    style(st, tint = 'text') {
      bt.setTint(tint === 'text' ? st.text : st.note).setAlpha(st.alpha);
      dy = st.dy;
      bt.setPosition(node.x, node.y + dy);
    },
    sync() {
      const lines = node.text?.lines ?? [];
      // Solo se une al cambiar: `sync` corre cuando el layout recalculó, nunca por frame.
      const s = lines.length === 1 ? (lines[0] ?? '') : lines.join('\n');
      if (s !== shown) {
        shown = s;
        bt.setText(s);
      }
      bt.setPosition(node.x, node.y + dy);
    },
    setVisible(on) {
      bt.setVisible(on);
    },
  };
}

export type Icon = Widget & {
  /** Frame de la hoja, o null para dejar el hueco vacío. */
  setFrame(frame: number | null): void;
  style(st: StateStyle): void;
};

export function createIcon(scene: Phaser.Scene, layer: LayerName, frame: number | null = null): Icon {
  const node = box({ w: fixed(ICON_SIZE), h: fixed(ICON_SIZE) });
  const img = scene.add
    .image(0, 0, SHEET_KEY, frame ?? 0)
    .setOrigin(0, 0)
    .setDepth(LAYER[layer]);
  let has = frame !== null;
  let visible = true;
  let dy = 0;
  setHidden(node, !has);
  const apply = (): void => {
    img.setVisible(visible && has);
  };
  apply();
  return {
    node,
    setFrame(f) {
      has = f !== null;
      setHidden(node, !has); // sin icono, el texto se queda con el sitio
      if (f !== null) img.setFrame(f);
      apply();
    },
    style(st) {
      img.setAlpha(st.alpha);
      dy = st.dy;
      img.setPosition(node.x, node.y + dy);
    },
    sync() {
      img.setPosition(node.x, node.y + dy);
    },
    setVisible(on) {
      visible = on;
      apply();
    },
  };
}

export type IconLabel = Widget & { readonly icon: Icon; readonly label: Label; style(st: StateStyle): void };

/** Icono y texto en fila, centrados en vertical; el texto se lleva el resto del ancho. */
export function createIconLabel(
  scene: Phaser.Scene,
  layer: LayerName,
  frame: number | null,
  value: string,
  opts: BoxOpts & { maxLines?: number; text?: TextStyleName } = {},
): IconLabel {
  const icon = createIcon(scene, layer, frame);
  // Con ancho pedido, la fila lo toma y el texto se queda con lo que deja el icono.
  const label = createLabel(scene, layer, value, { ...opts, w: opts.w === undefined ? FIT : fill() });
  const node = box({ dir: 'row', gap: SPACE.s, align: 'center', w: opts.w ?? FIT }, [icon.node, label.node]);
  return {
    node,
    icon,
    label,
    style(st) {
      icon.style(st);
      label.style(st);
    },
    sync() {
      icon.sync();
      label.sync();
    },
    setVisible(on) {
      icon.setVisible(on);
      label.setVisible(on);
    },
  };
}
