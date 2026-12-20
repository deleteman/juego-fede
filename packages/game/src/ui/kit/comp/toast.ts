// Avisos (ADR 0006), el feed: una pila de paneles cortos con icono y texto de hasta dos líneas, el más nuevo abajo.
// Los paneles salen de un pool; los datos van en un anillo y se repintan solo al entrar o caducar un aviso.
import type * as Phaser from 'phaser';
import { attach, box, fixed } from '../layout';
import { createIconLabel, createPanel, show, type Widget } from '../prims';
import { createPool } from '../pool';
import { stateStyle, UI_STATES, type UiState } from '../state';
import { SPACE, TOAST, type LayerName } from '../theme';

type Item = Widget & { set(frame: number | null, text: string, state: UiState): void };

function createItem(scene: Phaser.Scene, layer: LayerName, width: number): Item {
  const panel = createPanel(scene, layer, 'dark', { pad: SPACE.m, w: fixed(width) }, []);
  const content = createIconLabel(scene, layer, null, '', { maxLines: 2, w: fixed(width - 2 * SPACE.m) });
  attach(panel.node, content.node);
  let state: UiState = 'normal';
  return {
    node: panel.node,
    set(frame, text, st) {
      content.icon.setFrame(frame);
      content.label.set(text);
      state = st;
    },
    sync() {
      panel.sync();
      content.sync();
      panel.setState(state);
      content.style(stateStyle('dark', state));
    },
    setVisible(on) {
      panel.setVisible(on);
      content.setVisible(on);
    },
  };
}

export type Toasts = Widget & {
  push(frame: number | null, text: string, now: number, state?: UiState): void;
  /** Quita los caducados; devuelve si cambió algo (para recolocar). */
  update(now: number): boolean;
};

export function createToasts(scene: Phaser.Scene, layer: LayerName, width: number, capacity: number): Toasts {
  const node = box({ dir: 'col', gap: SPACE.s, w: fixed(width) });
  const pool = createPool(
    capacity,
    () => {
      const it = createItem(scene, layer, width);
      attach(node, it.node);
      return it;
    },
    (it, on) => show(it, on),
  );
  const text: string[] = new Array<string>(capacity).fill('');
  const frame = new Int32Array(capacity).fill(-1);
  const state = new Uint8Array(capacity);
  const until = new Float64Array(capacity);
  let n = 0;
  const syncOne = (it: Item): void => it.sync();
  const repaint = (): void => {
    pool.releaseAll();
    for (let i = 0; i < n; i++) {
      const it = pool.acquire();
      const f = frame[i] ?? -1;
      it?.set(f < 0 ? null : f, text[i] ?? '', UI_STATES[state[i] ?? 0] ?? 'normal');
    }
  };
  return {
    node,
    push(f, t, now, st = 'normal') {
      if (n === capacity) {
        // Lleno: se va el más viejo.
        for (let i = 1; i < n; i++) {
          text[i - 1] = text[i] ?? '';
          frame[i - 1] = frame[i] ?? -1;
          state[i - 1] = state[i] ?? 0;
          until[i - 1] = until[i] ?? 0;
        }
        n--;
      }
      text[n] = t;
      frame[n] = f ?? -1;
      state[n] = UI_STATES.indexOf(st);
      until[n] = now + TOAST.holdMs;
      n++;
      repaint();
    },
    update(now) {
      let k = 0;
      for (let i = 0; i < n; i++) {
        if ((until[i] ?? 0) <= now) continue;
        text[k] = text[i] ?? '';
        frame[k] = frame[i] ?? -1;
        state[k] = state[i] ?? 0;
        until[k] = until[i] ?? 0;
        k++;
      }
      if (k === n) return false;
      n = k;
      repaint();
      return true;
    },
    sync() {
      pool.forEachActive(syncOne);
    },
    setVisible(on) {
      pool.forEachActive(on ? (it) => it.setVisible(true) : (it) => it.setVisible(false));
    },
  };
}
